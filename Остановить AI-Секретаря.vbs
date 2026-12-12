Option Explicit
Dim fso, wmi, baseDir, pidFile, pid, procList, proc
baseDir = "D:\Web_new_GLM\ai-secretary"
pidFile = baseDir & "\data\server.pid"
Set fso = CreateObject("Scripting.FileSystemObject")
If fso.FileExists(pidFile) Then
  pid = Trim(fso.OpenTextFile(pidFile, 1).ReadAll)
  If IsNumeric(pid) Then
    Set wmi = GetObject("winmgmts:\\.\root\cimv2")
    Set procList = wmi.ExecQuery("SELECT * FROM Win32_Process WHERE ProcessId=" & pid)
    For Each proc In procList
      proc.Terminate
    Next
  End If
  fso.DeleteFile pidFile, True
End If
