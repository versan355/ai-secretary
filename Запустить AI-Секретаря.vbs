Option Explicit
Dim sh, fso, wmi, baseDir, pidFile, pid, running, wmiProc, start, newPid, rc, f, http, i
baseDir = "D:\Web_new_GLM\ai-secretary"
pidFile = baseDir & "\data\server.pid"
Set sh = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")
Set wmi = GetObject("winmgmts:\\.\root\cimv2")

running = False
If fso.FileExists(pidFile) Then
  pid = Trim(fso.OpenTextFile(pidFile, 1).ReadAll)
  If IsNumeric(pid) Then
    On Error Resume Next
    Err.Clear
    Set wmiProc = wmi.Get("Win32_Process.Handle='" & pid & "'")
    If Err.Number = 0 Then
      If Not wmiProc Is Nothing Then running = True
    End If
    On Error GoTo 0
  End If
End If

If Not running Then
  Set start = wmi.Get("Win32_ProcessStartup").SpawnInstance_()
  start.ShowWindow = 0
  newPid = 0
  rc = wmi.Get("Win32_Process").Create("node.exe node_modules\next\dist\bin\next start -p 3300", baseDir, start, newPid)
  If rc = 0 And newPid > 0 Then
    Set f = fso.CreateTextFile(pidFile, True)
    f.Write CStr(newPid)
    f.Close
  End If
End If

Set http = CreateObject("MSXML2.ServerXMLHTTP.6.0")
For i = 1 To 120
  Err.Clear
  On Error Resume Next
  http.open "GET", "http://localhost:3300/login", False
  http.send
  If Err.Number = 0 And (http.status = 200 Or http.status = 307 Or http.status = 302) Then
    On Error GoTo 0
    Exit For
  End If
  On Error GoTo 0
  WScript.Sleep 500
Next
sh.Run "http://localhost:3300"
