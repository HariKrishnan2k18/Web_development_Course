import { useEffect } from "react";
import { useDispatch } from "react-redux";
import { useLocation } from "react-router-dom";
import { clearUser, storeUser } from "../data/CurrentCourse";
import { API_URL } from "../utils/apiUrl";

// React Strict Mode mounts effects twice in development. Share the in-flight
// session check so the replay does not issue duplicate /users/me requests.
let sessionCheck;
function getSession() {
  if (!sessionCheck) {
    sessionCheck = fetch(API_URL + "/users/me", { credentials: "include" })
      .then(async response => ({ status: response.status, user: response.ok ? await response.json() : null }))
      .catch(() => ({ status: 0, user: null }))
      .finally(() => { sessionCheck = null; });
  }
  return sessionCheck;
}

export default function SessionRestore() {
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  useEffect(() => {
    if (pathname === "/course") return undefined;
    let active = true;
    getSession().then(({ status, user }) => {
      if (!active) return;
      if (user) dispatch(storeUser(user));
      else if (status === 401) dispatch(clearUser());
    });
    return () => { active = false; };
  }, [dispatch, pathname]);
  return null;
}
