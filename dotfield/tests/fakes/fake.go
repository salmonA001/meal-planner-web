// Test double for the Windows programs Dotfield-Setup runs. Used only by
// tests/test_installer.py inside a Wine prefix. The role comes from the arguments:
//
//	powershell.exe ... -File <script> -Out <path>  "downloads" Rainmeter: copies itself to <path>
//	                                                (DOTFIELD_FAKE_DOWNLOAD=fail makes it fail)
//	<setup>.exe /S ... /D=<dir>                     "installs" portable Rainmeter into <dir>
//	Rainmeter.exe                                   "runs" Rainmeter: writes launched.txt
package main

import (
	"fmt"
	"io"
	"os"
	"path/filepath"
	"strings"
)

func copyFile(from, to string) {
	src, err := os.Open(from)
	must(err)
	defer src.Close()
	dst, err := os.Create(to)
	must(err)
	defer dst.Close()
	_, err = io.Copy(dst, src)
	must(err)
}

func must(err error) {
	if err != nil {
		fmt.Fprintln(os.Stderr, err)
		os.Exit(3)
	}
}

func index(args []string, want string) int {
	for i, a := range args {
		if a == want {
			return i
		}
	}
	return -1
}

func main() {
	args := os.Args[1:]
	self, err := os.Executable()
	must(err)

	switch {
	case index(args, "-File") >= 0:
		if os.Getenv("DOTFIELD_FAKE_DOWNLOAD") == "fail" {
			fmt.Fprintln(os.Stderr, "Unable to connect to api.github.com")
			os.Exit(1)
		}
		copyFile(self, args[index(args, "-Out")+1])
		fmt.Println("Downloading Rainmeter-4.5.18.exe")

	case index(args, "/S") >= 0:
		cmdline := strings.Join(args, " ")
		dir := cmdline[strings.Index(cmdline, "/D=")+3:] // NSIS: /D= takes the rest of the line
		must(os.MkdirAll(dir, 0o755))
		copyFile(self, filepath.Join(dir, "Rainmeter.exe"))
		must(os.WriteFile(filepath.Join(dir, "setup-args.txt"), []byte(cmdline), 0o644))
		ini := filepath.Join(dir, "Rainmeter.ini")
		if _, err := os.Stat(ini); err != nil { // like the real installer: default layout only if missing
			must(os.WriteFile(ini, []byte("[Rainmeter]\r\n\r\n[illustro\\Clock]\r\nActive=1\r\n"), 0o644))
		}

	default:
		must(os.WriteFile(filepath.Join(filepath.Dir(self), "launched.txt"), []byte("1"), 0o644))
	}
}
