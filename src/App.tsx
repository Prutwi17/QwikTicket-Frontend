import { useEffect } from "react";
import { Route, Routes, useLocation } from "react-router-dom";
import Layout from "./components/Layout";
import RequireAuth from "./components/RequireAuth";
import BookingConfirmation from "./pages/BookingConfirmation";
import Checkout from "./pages/Checkout";
import Home from "./pages/Home";
import Login from "./pages/Login";
import MovieDetail from "./pages/MovieDetail";
import MyBookings from "./pages/MyBookings";
import NotFound from "./pages/NotFound";
import OwnerDashboard from "./pages/OwnerDashboard";
import Register from "./pages/Register";
import SeatMapPage from "./pages/SeatMapPage";
import TheatreDetail from "./pages/TheatreDetail";
import Theatres from "./pages/Theatres";

/** Scrolls to the top on route change only — query-only changes (in-page
 *  `?phase=` tabs) keep the reader's position. */
function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
}

export default function App() {
  return (
    <>
      <ScrollToTop />
      <Routes>
        <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="movies/:id" element={<MovieDetail />} />
        <Route path="theatres" element={<Theatres />} />
        <Route path="theatres/:id" element={<TheatreDetail />} />
        <Route path="shows/:showId/seats" element={<SeatMapPage />} />
        <Route
          path="shows/:showId/checkout"
          element={
            <RequireAuth>
              <Checkout />
            </RequireAuth>
          }
        />
        <Route
          path="bookings"
          element={
            <RequireAuth>
              <MyBookings />
            </RequireAuth>
          }
        />
        <Route
          path="bookings/:ref"
          element={
            <RequireAuth>
              <BookingConfirmation />
            </RequireAuth>
          }
        />
        <Route
          path="owner"
          element={
            <RequireAuth roles={["OWNER", "ADMIN"]}>
              <OwnerDashboard />
            </RequireAuth>
          }
        />
        <Route path="login" element={<Login />} />
        <Route path="register" element={<Register />} />
        <Route path="*" element={<NotFound />} />
      </Route>
      </Routes>
    </>
  );
}
