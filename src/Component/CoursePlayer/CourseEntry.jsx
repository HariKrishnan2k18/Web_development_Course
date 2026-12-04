import { waitForLearningSaves } from "./useLearningProgress";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useSearchParams } from "react-router-dom";
import { API_URL } from "../../utils/apiUrl";
import { storeUser, storeCourse } from "../../data/CurrentCourse";
import { fetchDataRequest } from "../../data/SubFolderSlice";
import VideoPlayer from "./CoursePlayer";
export default function CourseEntry() {
  const dispatch = useDispatch();
  const [params] = useSearchParams();
  const current = useSelector(s => s.currentCourse.course);
  const id = params.get("courseId") || current?.id;
  const [ready, setReady] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    setReady(false);
    setError("");
    waitForLearningSaves().then(() => fetch(API_URL + "/users/me", {
      credentials: "include", signal: controller.signal
    })).then(async r => {
      if (!r.ok) throw Error("Please sign in to continue learning.");
      return r.json();
    }).then(user => {
      const enrolled = user.courses?.find(c => String(c.id) === String(id));
      if (!enrolled) throw Error("You are not enrolled in this course.");
      if (active) {
        dispatch(storeUser(user));
        dispatch(storeCourse({
          id: enrolled.id,
          name: enrolled.courseName || "Your course"
        }));
        dispatch(fetchDataRequest({
          FOLDER_ID: enrolled.id
        }));
        setReady(true);
      }
    }).catch(e => {
      if (active) setError(e.message);
    });
    return () => {
      active = false;
      controller.abort();
    };
  }, [dispatch, id]);
  if (error) return <div role="alert" style={{
    padding: 32
  }}><p>{error}</p><Link to="/">Back to courses</Link></div>;
  return ready ? <VideoPlayer /> : <p role="status" style={{
    padding: 32
  }}>Restoring your learning…</p>;
}
