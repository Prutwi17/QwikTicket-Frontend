import { GoogleOAuthProvider } from "@react-oauth/google";
import ReactDOM from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { CityProvider } from "./context/CityContext";
import { SeatLockProvider } from "./context/SeatLockContext";
import { ToastProvider } from "./context/ToastContext";
import "./index.css";

const googleClientId = (import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined)?.trim() ?? "";

/**
 * Deliberately no React.StrictMode: its double-invoked effects would fire the
 * seat-lock acquire/release cycle twice on mount, briefly freeing a hold the
 * user just took.
 */
const appTree = (
  <BrowserRouter>
    <ToastProvider>
      <AuthProvider>
        <CityProvider>
          <SeatLockProvider>
            <App />
          </SeatLockProvider>
        </CityProvider>
      </AuthProvider>
    </ToastProvider>
  </BrowserRouter>
);

ReactDOM.createRoot(document.getElementById("root")!).render(
  googleClientId ? (
    <GoogleOAuthProvider clientId={googleClientId}>{appTree}</GoogleOAuthProvider>
  ) : (
    appTree
  ),
);
