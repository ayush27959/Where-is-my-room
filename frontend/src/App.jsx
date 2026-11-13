import { lazy, Suspense } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { ToastContainer } from "react-toastify";
import "react-toastify/dist/ReactToastify.css";
import SmartAssistant from "./components/marketplace/SmartAssistant";
import Guard from "./Guard";
import Loader from "./components/shared/loader";
import { LanguageProvider } from "./context/LanguageContext";

const SearchPage = lazy(() => import("./components/marketplace/SearchPage"));
const PropertyDetail = lazy(() => import("./components/marketplace/PropertyDetail"));
const Login = lazy(() => import("./components/Home"));
const Signup = lazy(() => import("./components/Home/Signup"));
const VerifyEmail = lazy(() => import("./components/Home/VerifyEmail"));
const ForgotPassword = lazy(() => import("./components/forgotPassword"));
const UserLayout = lazy(() => import("./components/user/UserLayout"));
const UserDashboard = lazy(() => import("./components/marketplace/UserDashboard"));
const AdminLayout = lazy(() => import("./components/Admin/AdminLayout"));
const AdminDashboard = lazy(() => import("./components/marketplace/AdminDashboard"));
const PageNotFound = lazy(() => import("./components/PageNotFound"));

const App = () => (
  <LanguageProvider>
    <BrowserRouter>
      <Suspense fallback={<Loader />}>
        <Routes>
        <Route path="/" element={<SearchPage />} />
        <Route path="/properties/:id" element={<PropertyDetail />} />
        <Route path="/login" element={<Login />} />
        <Route path="/home" element={<Login />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        <Route
          path="/app"
          element={
            <Guard endpoint="/api/user/session" role={["user", "tenant", "owner"]}>
              <UserLayout />
            </Guard>
          }
        >
          <Route index element={<UserDashboard />} />
          <Route path="dashboard" element={<UserDashboard />} />
          <Route path="account" element={<UserDashboard />} />
          <Route path="add-room" element={<UserDashboard />} />
          <Route path="support" element={<UserDashboard />} />
        </Route>

        <Route
          path="/admin"
          element={
            <Guard endpoint="/api/user/session" role="admin">
              <AdminLayout />
            </Guard>
          }
        >
          <Route index element={<AdminDashboard />} />
          <Route path="verification" element={<AdminDashboard />} />
        </Route>
        <Route path="*" element={<PageNotFound />} />
        </Routes>
        <SmartAssistant />
      </Suspense>
      <ToastContainer />
    </BrowserRouter>
  </LanguageProvider>
);

export default App;
