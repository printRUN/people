Option Explicit
Dim shell, fso, base, exe, launcher
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
base = fso.GetParentFolderName(WScript.ScriptFullName)
exe = base & "\node_modules\electron\dist\electron.exe"
launcher = base & "\start-anian.bat"
If Not fso.FileExists(launcher) Then
  MsgBox "The launcher is missing. Please restore start-anian.bat.", 16, "Anian"
  WScript.Quit 1
End If
If Not fso.FileExists(exe) Then
  MsgBox "First run: the Electron runtime is not installed yet." & vbCrLf & vbCrLf & _
         "A setup window will open. Choose Y to install dependencies, then the app will start." & vbCrLf & _
         "If Node.js is missing, install Node.js 20+ from https://nodejs.org/ first.", _
         64, "Anian"
  shell.Run "cmd.exe /c """ & launcher & """", 1, False
  WScript.Quit 0
End If
shell.Run "cmd.exe /c """ & launcher & """", 0, False
