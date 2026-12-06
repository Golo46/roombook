"""Run the existing benchmark through workerd on the runner's loopback interface."""
import sys
from http.cookiejar import CookieJar, DefaultCookiePolicy

from scripts import benchmark

base = "http://localhost:8787"
# workerd's development listener is plain HTTP on loopback. Keep the application
# cookie unchanged; only this disposable test client accepts it on that listener.
class LoopbackCookiePolicy(DefaultCookiePolicy):
    def return_ok_secure(self, cookie, request):
        if request.host == "localhost:8787":
            return True
        return super().return_ok_secure(cookie, request)

benchmark.CookieJar = lambda: CookieJar(policy=LoopbackCookiePolicy())
sys.argv = ["benchmark", "--url", base]
benchmark.main()
