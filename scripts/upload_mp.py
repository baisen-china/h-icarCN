"""上传微信小程序到后台。

Git Bash / cmd 对含空格与中文的路径转义困难（cli.bat 路径带空格和中文），
因此直接用 Python subprocess 以参数数组调用，绕开所有 shell 引号问题。
"""
import subprocess
import sys

CLI = r"C:\Program Files (x86)\Tencent\微信web开发者工具\cli.bat"
PROJECT = r"C:\c\manhole-app\dist\build\mp-weixin"
VERSION = sys.argv[1] if len(sys.argv) > 1 else "1.0.6"
DESC = sys.argv[2] if len(sys.argv) > 2 else "unified qr code: tools hub page"

print("上传版本 %s" % VERSION)
print("工程目录 %s" % PROJECT)

proc = subprocess.run(
    [CLI, "upload", "--project", PROJECT, "-v", VERSION, "-d", DESC],
    capture_output=True,
    text=True,
    encoding="utf-8",
    errors="replace",
    shell=False,
    timeout=900,
)

out = (proc.stdout or "") + (proc.stderr or "")
print(out.strip())
print("=== exit code: %d ===" % proc.returncode)
sys.exit(proc.returncode)
