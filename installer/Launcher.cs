// FallenLineage.exe: serves the game folder on this PC only and opens it in its own window (Edge or Chrome app mode).
using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Net.Sockets;
using System.Text;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Launcher {
  const int Port = 47653; // never change: saves belong to this address
  const string Title = "Fallen Lineage";
  static string gameDir;

  [STAThread] static int Main(string[] args) {
    string here = AppDomain.CurrentDomain.BaseDirectory;
    string data = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "FallenLineageData");
    bool serveOnly = false, silent = false, uninstall = false;
    foreach (string a in args) {
      if (a == "/uninstall") uninstall = true; else if (a == "/silent") silent = true; else if (a == "/serve") serveOnly = true;
      else if (a.StartsWith("/data=")) data = a.Substring(6);
    }
    if (uninstall) return Uninstall(here, data, silent);
    gameDir = Path.GetFullPath(Path.Combine(here, "game"));
    if (!File.Exists(Path.Combine(gameDir, "index.html"))) { Msg("게임 파일을 찾을 수 없습니다. 다시 설치해 주세요.", MessageBoxIcon.Error); return 1; }
    string url = "http://127.0.0.1:" + Port + "/";
    bool first; using (Mutex mx = new Mutex(true, "FallenLineageGame", out first)) {
      if (!first) { Open(url, data); return 0; } // already running: just bring up a window
      TcpListener srv = new TcpListener(IPAddress.Loopback, Port);
      try { srv.Start(); } catch (SocketException) { Msg("다른 프로그램이 게임에 필요한 포트(" + Port + ")를 쓰고 있습니다. 컴퓨터를 다시 시작한 뒤 실행해 주세요.", MessageBoxIcon.Error); return 1; }
      Thread t = new Thread(delegate() { while (true) { TcpClient c; try { c = srv.AcceptTcpClient(); } catch { return; } ThreadPool.QueueUserWorkItem(delegate { Serve(c); }); } });
      t.IsBackground = true; t.Start();
      if (serveOnly) { Thread.Sleep(Timeout.Infinite); return 0; }
      Process p = Open(url, data);
      if (p == null) { MessageBox.Show("기본 브라우저에서 게임을 열었습니다.\n게임을 끝낸 뒤 이 창의 확인을 눌러 주세요.", Title); return 0; }
      p.WaitForExit();
      string l = Path.Combine(data, "lockfile"); // the browser keeps this file open while any game window is open
      for (int idle = 0; idle < 10; idle++) { Thread.Sleep(1000); if (Held(l)) idle = -1; } // the browser may restart itself on its very first run: stop only after 10 quiet seconds
      srv.Stop();
    }
    return 0;
  }
  static bool Held(string f) {
    if (!File.Exists(f)) return false;
    try { using (new FileStream(f, FileMode.Open, FileAccess.ReadWrite, FileShare.None)) { } return false; } catch (FileNotFoundException) { return false; } catch { return true; }
  }
  static void Msg(string s, MessageBoxIcon i) { MessageBox.Show(s, Title, MessageBoxButtons.OK, i); }

  static string FindBrowser() {
    foreach (string exe in new[] { "msedge.exe", "chrome.exe" })
      foreach (RegistryKey root in new[] { Registry.CurrentUser, Registry.LocalMachine })
        using (RegistryKey k = root.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\App Paths\" + exe)) {
          string p = k == null ? null : k.GetValue(null) as string; if (p != null && File.Exists(p.Trim('"'))) return p.Trim('"');
        }
    return null;
  }
  static Process Open(string url, string data) {
    string b = FindBrowser();
    if (b == null) { Process.Start(url); return null; }
    Directory.CreateDirectory(data);
    ProcessStartInfo i = new ProcessStartInfo(b, "--app=" + url + " --user-data-dir=\"" + data + "\" --start-maximized --no-first-run --no-default-browser-check --disable-background-mode --autoplay-policy=no-user-gesture-required");
    i.UseShellExecute = false; return Process.Start(i);
  }

  static readonly Dictionary<string, string> Types = new Dictionary<string, string> {
    { ".html", "text/html; charset=utf-8" }, { ".js", "text/javascript; charset=utf-8" }, { ".css", "text/css; charset=utf-8" }, { ".json", "application/json" }, { ".png", "image/png" }, { ".ico", "image/x-icon" }, { ".woff2", "font/woff2" }, { ".txt", "text/plain; charset=utf-8" } };
  static void Serve(TcpClient c) {
    try {
      using (c) {
        c.ReceiveTimeout = 10000; c.SendTimeout = 10000; NetworkStream s = c.GetStream();
        StringBuilder sb = new StringBuilder(); byte[] buf = new byte[4096];
        while (sb.ToString().IndexOf("\r\n\r\n") < 0) { int n = s.Read(buf, 0, buf.Length); if (n <= 0 || sb.Length > 65536) return; sb.Append(Encoding.ASCII.GetString(buf, 0, n)); }
        string[] rq = sb.ToString().Split(new[] { "\r\n" }, 2, StringSplitOptions.None)[0].Split(' ');
        if (rq.Length < 2) return;
        string code = "404 Not Found", type = "text/plain"; byte[] body = new byte[0];
        if (rq[0] != "GET" && rq[0] != "HEAD") code = "405 Method Not Allowed";
        else {
          string path = Uri.UnescapeDataString(rq[1].Split('?')[0]).TrimStart('/'); if (path == "") path = "index.html";
          string f = null; try { f = Path.GetFullPath(Path.Combine(gameDir, path)); } catch { }
          if (f != null && f.StartsWith(gameDir + "\\", StringComparison.OrdinalIgnoreCase) && File.Exists(f)) { // nothing outside the game folder
            body = File.ReadAllBytes(f); code = "200 OK"; if (!Types.TryGetValue(Path.GetExtension(f).ToLowerInvariant(), out type)) type = "application/octet-stream";
          }
        }
        byte[] h = Encoding.ASCII.GetBytes("HTTP/1.1 " + code + "\r\nContent-Type: " + type + "\r\nContent-Length: " + body.Length + "\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nConnection: close\r\n\r\n");
        s.Write(h, 0, h.Length); if (rq[0] == "GET") s.Write(body, 0, body.Length); s.Flush();
      }
    } catch { }
  }

  static int Uninstall(string here, string data, bool silent) {
    if (!silent && MessageBox.Show("Fallen Lineage를 컴퓨터에서 삭제할까요?", Title, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return 0;
    bool free; using (new Mutex(true, "FallenLineageGame", out free)) { }
    if (!free) { if (!silent) Msg("게임이 실행 중입니다. 게임 창을 닫고 다시 시도해 주세요.", MessageBoxIcon.Warning); return 2; }
    bool wipe = !silent && Directory.Exists(data) && MessageBox.Show("저장한 게임 기록도 지울까요?\n\n'아니요'를 누르면 기록이 남아, 다시 설치했을 때 이어서 할 수 있습니다.", Title, MessageBoxButtons.YesNo, MessageBoxIcon.Warning, MessageBoxDefaultButton.Button2) == DialogResult.Yes;
    string list = Path.Combine(here, "shortcuts.txt");
    try { if (File.Exists(list)) foreach (string l in File.ReadAllLines(list)) if (l.EndsWith("Fallen Lineage.lnk") && File.Exists(l)) File.Delete(l); } catch { }
    try { Registry.CurrentUser.DeleteSubKeyTree(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\FallenLineage", false); } catch { }
    string g = Path.Combine(here, "game"); try { if (File.Exists(Path.Combine(g, "index.html"))) Directory.Delete(g, true); File.Delete(list); } catch { }
    if (wipe) try { Directory.Delete(data, true); } catch { Msg("저장 기록 일부를 지우지 못했습니다:\n" + data, MessageBoxIcon.Warning); }
    if (!silent) Msg("삭제했습니다.", MessageBoxIcon.Information);
    // the running exe cannot delete itself: a hidden command does it a moment later (rd without /s removes the folder only if it is empty)
    string dir = here.TrimEnd('\\'); ProcessStartInfo i = new ProcessStartInfo("cmd.exe", "/c ping -n 3 127.0.0.1 >nul & del \"" + Application.ExecutablePath + "\" & rd \"" + dir + "\"");
    i.CreateNoWindow = true; i.UseShellExecute = false; i.WorkingDirectory = Path.GetTempPath(); Process.Start(i); return 0;
  }
}
