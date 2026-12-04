import { useDispatch } from "react-redux";
import { rememberProgress } from "../../data/CurrentCourse";
import { useEffect, useRef, useState } from "react";
import { API_URL } from "../../utils/apiUrl";
// Serialize writes so a slow save cannot overwrite a newer playback position.
let writes = Promise.resolve();
export const waitForLearningSaves = () => writes;
export default function useLearningProgress({
  userId,
  courseId,
  file,
  folder,
  initialPosition = 0
}) {
  const dispatch = useDispatch();
  const videoRef = useRef(null);
  const restored = useRef(false);
  const snapshot = useRef(null);
  const lastSave = useRef(0);
  const latest = useRef(null);
  const [status, setStatus] = useState("");
  const mounted = useRef(true);
  const details = useRef({
    userId,
    courseId,
    file,
    folder
  });
  details.current = {
    userId,
    courseId,
    file,
    folder
  };
  const save = useRef(null);
  save.current = () => {
    const v = videoRef.current || snapshot.current;
    if (!v || !restored.current || !Number.isFinite(v.duration) || v.duration <= 0) return;
    const {
      userId,
      courseId,
      file,
      folder
    } = details.current;
    if (!userId || !courseId) return;
    const body = {
      video: file,
      folder: folder || undefined,
      position: Math.min(v.currentTime, v.duration),
      duration: v.duration
    };
    if (latest.current === body.position) return;
    dispatch(rememberProgress({
      userId,
      courseId,
      ...body
    }));
    latest.current = body.position;
    lastSave.current = Date.now();
    if (mounted.current) setStatus("Saving progress…");
    writes = writes.catch(() => {}).then(async () => {
      const r = await fetch(API_URL + "/users/me/learning/" + encodeURIComponent(courseId) + "/progress", {
        method: "PATCH",
        signal: AbortSignal.timeout(30000),
        credentials: "include",
        keepalive: true,
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(body)
      });
      if (!r.ok) throw new Error("Save failed");
    }).then(() => {
      if (mounted.current) setStatus("Progress saved");
    }).catch(() => {
      latest.current = null;
      if (mounted.current) setStatus("Progress not saved. Check your connection; retrying during playback.");
    });
  };
  useEffect(() => {
    mounted.current = true;
    const flush = () => save.current();
    const hidden = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", hidden);
    const timer = setInterval(flush, 15000);
    return () => {
      flush();
      mounted.current = false;
      clearInterval(timer);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", hidden);
    };
  }, []);
  return {
    videoRef,
    status,
    onLoadedMetadata: () => {
      const v = videoRef.current;
      if (!v) return;
      v.currentTime = Math.min(Math.max(0, latest.current ?? initialPosition), Number.isFinite(v.duration) ? v.duration : initialPosition);
      restored.current = true;
    },
    onTimeUpdate: () => {
      const v = videoRef.current;
      if (v) snapshot.current = {
        currentTime: v.currentTime,
        duration: v.duration
      };
      if (Date.now() - lastSave.current >= 15000) save.current();
    },
    onPause: () => save.current(),
    onSeeked: () => save.current(),
    onEnded: () => save.current()
  };
}
