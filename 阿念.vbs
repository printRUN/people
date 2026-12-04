Option Explicit
Dim shell, fso, base, exe, launcher
Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
base = fso.GetParentFolderName(WScript.ScriptFullName)
exe = base & "\node_modules\electron\dist\electron.exe"
launcher = base & "\start-anian.bat"
If Not fso.FileExists(exe) Then
  MsgBox "The Electron runtime is missing." & vbCrLf & vbCrLf & _
         "Open a terminal in this folder and run: npm install" & vbCrLf & _
         "See README.md if the download is slow.", _
         16, "Anian"
  WScript.Quit 1
End If
If Not fso.FileExists(launcher) Then
  MsgBox "The launcher is missing. Please restore start-anian.bat.", 16, "Anian"
  WScript.Quit 1
End If
shell.Run "cmd.exe /c """ & launcher & """", 0, False
