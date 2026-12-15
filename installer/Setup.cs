// FallenLineage-Setup.exe: copies the embedded files to the user's own program folder (no administrator rights), makes shortcuts and an uninstall entry.
using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Threading;
using System.Windows.Forms;
using Microsoft.Win32;

static class Setup {
  const string Name = "Fallen Lineage";
  static string dir = Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), @"Programs\FallenLineage");
  static string desk = Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), menu = Environment.GetFolderPath(Environment.SpecialFolder.Programs);

  [STAThread] static int Main(string[] args) {
    bool silent = false;
    foreach (string a in args) { if (a == "/silent") silent = true; else if (a.StartsWith("/dir=")) dir = a.Substring(5); else if (a.StartsWith("/shortcuts=")) { desk = a.Substring(11); menu = null; } }
    if (silent) { try { Install(true); return 0; } catch (Exception e) { Console.Error.WriteLine(e); return 1; } }
    Application.EnableVisualStyles(); Application.Run(Window()); return 0;
  }

  static void Install(bool desktop) {
    bool free; using (new Mutex(true, "FallenLineageGame", out free)) { }
    if (!free) throw new Exception("게임이 실행 중입니다. 게임 창을 닫고 다시 눌러 주세요.");
    Directory.CreateDirectory(dir); string game = Path.Combine(dir, "game"), exe = Path.Combine(dir, "FallenLineage.exe");
    if (File.Exists(Path.Combine(game, "index.html"))) Directory.Delete(game, true); // an older version of the game; saves live elsewhere
    long size = 0;
    using (Stream s = Assembly.GetExecutingAssembly().GetManifestResourceStream("payload.zip"))
    using (ZipArchive z = new ZipArchive(s, ZipArchiveMode.Read))
      foreach (ZipArchiveEntry e in z.Entries) { string f = Path.Combine(dir, e.FullName.Replace('/', '\\')); Directory.CreateDirectory(Path.GetDirectoryName(f)); e.ExtractToFile(f, true); size += e.Length; }
    string links = "";
    if (desktop) links += Link(desk, exe) + "\r\n"; if (menu != null) links += Link(menu, exe) + "\r\n";
    File.WriteAllText(Path.Combine(dir, "shortcuts.txt"), links);
    using (RegistryKey k = Registry.CurrentUser.CreateSubKey(@"Software\Microsoft\Windows\CurrentVersion\Uninstall\FallenLineage")) {
      k.SetValue("DisplayName", Name); k.SetValue("DisplayIcon", exe); k.SetValue("DisplayVersion", "1.0"); k.SetValue("Publisher", Name); k.SetValue("InstallLocation", dir);
      k.SetValue("UninstallString", "\"" + exe + "\" /uninstall"); k.SetValue("EstimatedSize", (int)(size / 1024), RegistryValueKind.DWord); k.SetValue("NoModify", 1); k.SetValue("NoRepair", 1);
    }
  }
  static string Link(string folder, string exe) {
    Directory.CreateDirectory(folder); string f = Path.Combine(folder, Name + ".lnk");
    Type t = Type.GetTypeFromProgID("WScript.Shell"); dynamic sh = Activator.CreateInstance(t); dynamic l = sh.CreateShortcut(f);
    l.TargetPath = exe; l.WorkingDirectory = dir; l.IconLocation = exe + ",0"; l.Description = Name; l.Save(); return f;
  }

  static Form Window() {
    Form w = new Form(); w.Text = Name + " 설치"; w.Font = new Font("Malgun Gothic", 10f); w.AutoScaleDimensions = new SizeF(96, 96); w.AutoScaleMode = AutoScaleMode.Dpi; w.ClientSize = new Size(460, 250);
    w.FormBorderStyle = FormBorderStyle.FixedDialog; w.MaximizeBox = false; w.StartPosition = FormStartPosition.CenterScreen; w.BackColor = Color.FromArgb(24, 22, 32); w.ForeColor = Color.White;
    try { w.Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath); } catch { }
    Label h = new Label(); h.Text = "FALLEN LINEAGE"; h.Font = new Font("Georgia", 20f, FontStyle.Bold); h.ForeColor = Color.FromArgb(232, 196, 110); h.SetBounds(24, 20, 412, 42);
    Label d = new Label(); d.Text = "설치 위치\n" + dir; d.ForeColor = Color.Silver; d.SetBounds(26, 72, 412, 62);
    CheckBox c = new CheckBox(); c.Text = "바탕화면에 아이콘 만들기"; c.Checked = true; c.SetBounds(28, 142, 400, 28);
    Button b = new Button(); b.Text = "설치"; b.SetBounds(296, 190, 140, 40); b.FlatStyle = FlatStyle.Flat; b.BackColor = Color.FromArgb(232, 196, 110); b.ForeColor = Color.Black; w.AcceptButton = b; bool done = false;
    b.Click += delegate {
      if (done) { Process.Start(Path.Combine(dir, "FallenLineage.exe")); w.Close(); return; }
      b.Enabled = false; w.Refresh();
      try { Install(c.Checked); done = true; d.Text = "설치가 끝났습니다.\n시작 메뉴의 Fallen Lineage 로도 실행할 수 있습니다."; c.Visible = false; b.Text = "게임 시작"; }
      catch (Exception e) { MessageBox.Show(w, "설치하지 못했습니다.\n" + e.Message, Name, MessageBoxButtons.OK, MessageBoxIcon.Error); }
      b.Enabled = true;
    };
    w.Controls.AddRange(new Control[] { h, d, c, b }); return w;
  }
}
