import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { execFile } from 'child_process';
import { randomUUID } from 'crypto';
import { promises as fs } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { promisify } from 'util';
import { print } from 'pdf-to-printer';
import puppeteer from 'puppeteer';

const execFileAsync = promisify(execFile);

// Envía los bytes tal cual a la cola de Windows (datatype RAW), sin pasar por el driver gráfico.
// Se ejecuta con PowerShell; la impresora y el archivo llegan por variables de entorno.
const RAW_PRINT_SCRIPT = `
$ErrorActionPreference = 'Stop'
try {
Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Runtime.InteropServices;

public class RawPrinter
{
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Ansi)]
    public class DOCINFOA
    {
        [MarshalAs(UnmanagedType.LPStr)] public string pDocName;
        [MarshalAs(UnmanagedType.LPStr)] public string pOutputFile;
        [MarshalAs(UnmanagedType.LPStr)] public string pDataType;
    }

    [DllImport("winspool.Drv", EntryPoint = "OpenPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool OpenPrinter([MarshalAs(UnmanagedType.LPStr)] string szPrinter, out IntPtr hPrinter, IntPtr pd);

    [DllImport("winspool.Drv", EntryPoint = "ClosePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool ClosePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "StartDocPrinterA", SetLastError = true, CharSet = CharSet.Ansi, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool StartDocPrinter(IntPtr hPrinter, Int32 level, [In, MarshalAs(UnmanagedType.LPStruct)] DOCINFOA di);

    [DllImport("winspool.Drv", EntryPoint = "EndDocPrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool EndDocPrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "StartPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool StartPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "EndPagePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool EndPagePrinter(IntPtr hPrinter);

    [DllImport("winspool.Drv", EntryPoint = "WritePrinter", SetLastError = true, ExactSpelling = true, CallingConvention = CallingConvention.StdCall)]
    public static extern bool WritePrinter(IntPtr hPrinter, IntPtr pBytes, Int32 dwCount, out Int32 dwWritten);

    public static void Send(string printer, string file)
    {
        byte[] bytes = File.ReadAllBytes(file);
        IntPtr h;
        if (!OpenPrinter(printer, out h, IntPtr.Zero))
            throw new Exception("No se pudo abrir la impresora '" + printer + "' (error " + Marshal.GetLastWin32Error() + ")");
        try
        {
            DOCINFOA di = new DOCINFOA();
            di.pDocName = "Ticket";
            di.pDataType = "RAW";
            if (!StartDocPrinter(h, 1, di))
                throw new Exception("StartDocPrinter fallo (error " + Marshal.GetLastWin32Error() + ")");
            try
            {
                if (!StartPagePrinter(h))
                    throw new Exception("StartPagePrinter fallo (error " + Marshal.GetLastWin32Error() + ")");
                IntPtr p = Marshal.AllocCoTaskMem(bytes.Length);
                try
                {
                    Marshal.Copy(bytes, 0, p, bytes.Length);
                    int written;
                    if (!WritePrinter(h, p, bytes.Length, out written) || written != bytes.Length)
                        throw new Exception("WritePrinter fallo (error " + Marshal.GetLastWin32Error() + ")");
                }
                finally { Marshal.FreeCoTaskMem(p); }
                EndPagePrinter(h);
            }
            finally { EndDocPrinter(h); }
        }
        finally { ClosePrinter(h); }
    }
}
'@
[RawPrinter]::Send($env:RAW_PRINTER, $env:RAW_FILE)
} catch {
[Console]::Error.WriteLine($_.Exception.Message)
exit 1
}
`;

@Injectable()
export class PrintingService {
  private readonly logger = new Logger(PrintingService.name);

  /**
   * Imprime un HTML en la impresora indicada, sin diálogo.
   * El alto del PDF se ajusta al contenido, como un rollo continuo.
   */
  async printHtml(
    html: string,
    printerName: string,
    paperWidthMm: number,
  ): Promise<void> {
    const pdfPath = join(tmpdir(), `print-${randomUUID()}.pdf`);

    try {
      const pdf = await this.htmlToPdf(html, paperWidthMm);
      await fs.writeFile(pdfPath, pdf);

      await print(pdfPath, {
        printer: printerName,
        scale: 'noscale',
        orientation: 'portrait',
      });
    } catch (error) {
      this.logger.error(
        `No se pudo imprimir en "${printerName}"`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException(
        `No se pudo imprimir en "${printerName}". Revisa que esté encendida y con papel.`,
      );
    } finally {
      await fs.unlink(pdfPath).catch(() => undefined);
    }
  }

  /**
   * Envía bytes ESC/POS directo a la impresora (modo RAW).
   * El texto sale con la tipografía interna de la impresora: nítido, sin pasar por imagen.
   */
  async printRaw(data: Buffer, printerName: string): Promise<void> {
    const file = join(tmpdir(), `ticket-${randomUUID()}.bin`);

    try {
      await fs.writeFile(file, data);
      const encoded = Buffer.from(RAW_PRINT_SCRIPT, 'utf16le').toString('base64');
      await execFileAsync(
        'powershell.exe',
        [
          '-NoProfile',
          '-NonInteractive',
          '-ExecutionPolicy',
          'Bypass',
          '-EncodedCommand',
          encoded,
        ],
        {
          windowsHide: true,
          timeout: 20_000,
          env: { ...process.env, RAW_PRINTER: printerName, RAW_FILE: file },
        },
      );
    } catch (error) {
      const detail =
        error && typeof error === 'object' && 'stderr' in error
          ? String((error as { stderr: unknown }).stderr)
          : error instanceof Error
            ? error.message
            : String(error);
      this.logger.error(`No se pudo imprimir en "${printerName}": ${detail}`);
      throw new ServiceUnavailableException(
        `No se pudo imprimir en "${printerName}". Revisa que esté encendida y con papel.`,
      );
    } finally {
      await fs.unlink(file).catch(() => undefined);
    }
  }

  async htmlToPdf(html: string, paperWidthMm: number): Promise<Buffer> {
    const browser = await puppeteer.launch({ headless: true });
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'load' });

      // Alto real del contenido en px de CSS
      const contentHeight = await page.evaluate(
        () => document.documentElement.scrollHeight,
      );

      const pdf = await page.pdf({
        width: `${paperWidthMm}mm`,
        height: `${contentHeight + 8}px`,
        margin: { top: '0', right: '0', bottom: '0', left: '0' },
        printBackground: true,
        pageRanges: '1',
      });
      return Buffer.from(pdf);
    } finally {
      await browser.close();
    }
  }
}