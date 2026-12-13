package main

import "testing"

func TestLoopbackAddress(t *testing.T) {
	for _, address := range []string{"127.0.0.1:0", "127.0.0.2:65535", "[::1]:9020"} {
		if got, err := loopbackAddress(address); err != nil || got != address {
			t.Errorf("%s: got %q, %v", address, got, err)
		}
	}
	if got, err := loopbackAddress("localhost:0"); err != nil || got != "127.0.0.1:0" {
		t.Errorf("localhost: got %q, %v", got, err)
	}
	for _, address := range []string{":8080", "0.0.0.0:0", "[::]:0", "192.0.2.1:80", "example.org:8080", "invalid"} {
		if _, err := loopbackAddress(address); err == nil {
			t.Errorf("unexpectedly accepted %q", address)
		}
	}
}

func TestHTTPTimeouts(t *testing.T) {
	s := newHTTPServer()
	if s.ReadHeaderTimeout <= 0 || s.ReadTimeout <= 0 || s.WriteTimeout <= 0 || s.IdleTimeout <= 0 {
		t.Fatal("expected finite HTTP timeouts")
	}
}
