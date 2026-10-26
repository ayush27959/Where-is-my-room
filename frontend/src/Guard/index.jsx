import { useEffect, useState } from "react";
import http from "../utils/http";
import { Navigate , Outlet } from "react-router-dom";
import Loader from "../components/shared/loader";
// import { verifyToken } from "../../../Backend/src/user/user.controller";

const Guard = ({ endpoint, role, children }) => {
  const [authorized, setAuthorized] = useState(false);
  const [loader, setLoader] = useState(true);
  const [user, setUser] = useState(null);

  useEffect(() => {
    const verifyToken = async () => {
      try {
        const { data } = await http.get(endpoint);
        sessionStorage.setItem("userInfo", JSON.stringify(data));
        setUser(data?.role);
        setAuthorized(true);
      } catch {
        sessionStorage.removeItem("userInfo");
        setUser(null);
        setAuthorized(false);
      } finally {
        setLoader(false);
      }
    };
    verifyToken();
  }, [endpoint]);

  if (loader) return <Loader />;
  const allowedRoles = Array.isArray(role) ? role : [role];
  if (authorized && allowedRoles.includes(user)) return children;
  return <Navigate to="/" replace />;
};
export default Guard;