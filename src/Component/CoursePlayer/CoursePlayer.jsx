import { Link } from "react-router-dom";
/* eslint-disable react-hooks/exhaustive-deps */
import React, { useEffect, useState, useRef } from "react";
import {
  Container,
  LeftContainer,
  RightContainer,
  SubFolderDiv,
  VideoWrapper,
  NowPlayingBar,
  NowPlayingLabel,
  NowPlayingTitle,
  CourseTitleSection,
  BackButton,
  CourseContentHeader,
  HeaderTitle,
  HeaderMetaRow,
  HeaderStats,
  ExpandAllButton,
} from "./styled.components";
import { isMobile } from "react-device-detect";
import { useTheme } from "styled-components";
import { useSelector } from "react-redux";
import CourseLoading from "./CourseLoading";
import {
  cleanFileName,
  sortName,
  formatTotalCourseDuration,
} from "../../utils/helper";
import { fetchApiData } from "../../data/SubFolderSlice/api";
import { useNavigate } from "react-router-dom";

import { isEmpty } from "lodash";
import ContentList from "../ContentList/ContentList";
import CourseFilePreview from "./CourseFilePreview";
import { FaArrowLeft } from "react-icons/fa";

const VideoPlayer = () => {
  const theme = useTheme();
  const { loading, data, error } = useSelector((s) => s.subFolderData);
  const { course, user } = useSelector((s) => s.currentCourse);
  const savedCourse = user?.courses?.find((item) => String(item.id) === String(course?.id));
  const [currentVideo, setCurrentVideo] = useState(null);
  const [subFolders, setSubFolders] = useState([]);
  const [expandedFolderIds, setExpandedFolderIds] = useState([]);
  const [folderVideosMap, setFolderVideosMap] = useState({});
  const [folderLoadingMap, setFolderLoadingMap] = useState({});
  const [currentSubFolder, setCurrentSubFolder] = useState(null);
  const navigate = useNavigate();

  const folderRequests = useRef(new Map());
  const folderCache = useRef(new Map());

  // Pick up the last lesson for this course, but the player starts it at 0.
  // This makes Start Course open a video while keeping saved timestamps out of
  // the playback startup path.
  useEffect(() => {
    if (!currentVideo && savedCourse?.current_video) {
      setCurrentVideo(savedCourse.current_video);
    }
  }, [savedCourse, currentVideo]);

  // Initialize folders when course data arrives
  useEffect(() => {
    if (isEmpty(course)) {
      navigate("/");
    } else if (Array.isArray(data)) {
      const folders = data.filter(
        (file) => file.mimeType === "application/vnd.google-apps.folder"
      );
      const sorted = sortName(folders);
      setSubFolders(sorted);

      // Expand the last active section when available, otherwise the first.
      if (sorted.length > 0 && expandedFolderIds.length === 0) {
        const savedFolder = savedCourse?.current_folder;
        const initialFolder = sorted.find((folder) => folder.id === savedFolder?.id) || sorted[0];
        setCurrentSubFolder(initialFolder);
        setExpandedFolderIds([initialFolder.id]);
        fetchFolderVideos(initialFolder.id);
      }
    }
  }, [data, course?.id]);

  // If this is a learner's first visit to the course, start its first lecture
  // after the initial section list is ready.
  useEffect(() => {
    if (currentVideo?.id || !currentSubFolder?.id || folderLoadingMap[currentSubFolder.id]) return;
    const files = folderVideosMap[currentSubFolder.id];
    const firstVideo = files?.find((file) => file.mimeType?.startsWith("video/"));
    if (firstVideo) setCurrentVideo(firstVideo);
  }, [currentVideo?.id, currentSubFolder?.id, folderVideosMap, folderLoadingMap]);

  // Fetch videos for a specific folder
  const fetchFolderVideos = async (folderId) => {
    if (folderCache.current.has(folderId)) return folderCache.current.get(folderId);
    if (folderRequests.current.has(folderId)) return folderRequests.current.get(folderId);
    const request = loadFolderVideos(folderId);
    folderRequests.current.set(folderId, request);
    try { return await request; } finally { folderRequests.current.delete(folderId); }
  };

  const loadFolderVideos = async (folderId) => {

    setFolderLoadingMap((prev) => ({ ...prev, [folderId]: true }));
    try {
      const res = await fetchApiData({
        payload: {
          FOLDER_ID: folderId,
          API_KEY: course?.apikey,
        },
      });
      const sortedVideos = sortName(res || []);
      folderCache.current.set(folderId, sortedVideos);
      setFolderVideosMap((prev) => ({
        ...prev,
        [folderId]: sortedVideos,
      }));
      return sortedVideos;
    } catch (err) {
      console.error("Error loading folder videos:", folderId, err);
      return [];
    } finally {
      setFolderLoadingMap((prev) => ({ ...prev, [folderId]: false }));
    }
  };

  // Videos and supporting files share the same viewing area.
  const handleVideoSelect = async (video, subfolder) => {
    if (!video?.id) return;
    window.scrollTo({ top: 0, behavior: "smooth" });
    const activeFolder = subfolder || currentSubFolder;
    if (activeFolder) {
      setCurrentSubFolder(activeFolder);
      // Ensure the folder containing this video stays expanded
      setExpandedFolderIds((prev) =>
        prev.includes(activeFolder.id) ? prev : [...prev, activeFolder.id]
      );
    }

    if (video.id === currentVideo?.id) return;
    setCurrentVideo(video);

  };

  // Toggle individual section accordion
  const handleToggleFolder = (folder) => {
    const isOpen = expandedFolderIds.includes(folder.id);
    if (isOpen) {
      setExpandedFolderIds((prev) => prev.filter((id) => id !== folder.id));
    } else {
      setExpandedFolderIds((prev) => [...prev, folder.id]);
      if (!folderVideosMap[folder.id]) {
        fetchFolderVideos(folder.id);
      }
    }
  };

  // Check if all sections are expanded
  const allExpanded =
    subFolders.length > 0 &&
    subFolders.every((f) => expandedFolderIds.includes(f.id));

  // Toggle "Expand all sections" / "Collapse all sections"
  const handleToggleAllSections = async () => {
    if (allExpanded) {
      setExpandedFolderIds([]);
    } else {
      const allIds = subFolders.map((f) => f.id);
      setExpandedFolderIds(allIds);

      // Load only on explicit expansion; serialize to leave bandwidth for video.
      for (const folder of subFolders) await fetchFolderVideos(folder.id);
    }
  };

  const isVideoSelected = currentVideo?.mimeType?.startsWith("video/");

  // Compute total lectures and total course length
  const totalLecturesCount = Object.values(folderVideosMap).reduce(
    (acc, list) =>
      acc +
      (Array.isArray(list)
        ? list.filter((file) => file.mimeType === "video/mp4").length
        : 0),
    0
  );
  const totalDurationText = formatTotalCourseDuration(folderVideosMap);

  if (loading) {
    return (
      <CourseLoading name={course?.name} />
    );
  }
  if (error) {
    return (
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          height: "60vh",
          flexDirection: "column",
          gap: "16px",
          color: theme.colorMuted,
          fontFamily: "Inter, sans-serif",
        }}
      >
        <span style={{ fontSize: "48px" }}>⚠️</span>
        <span style={{ fontSize: "16px", fontWeight: 600 }}>
          Failed to load course content
        </span>
        <BackButton onClick={() => navigate("/")}>
          <FaArrowLeft /> Back to Courses
        </BackButton>
      </div>
    );
  }

  return (
    <>
      <div style={{ padding: "16px 24px" }}><Link to="/">← Explore courses</Link></div>
      <Container>
        {/* ── Left: Video Panel ── */}
        <LeftContainer>
          {currentVideo?.id ? (
            <CourseFilePreview key={currentVideo.id} file={currentVideo} userId={user?.id} courseId={course.id} folder={currentSubFolder} />
          ) : (
            <VideoWrapper>
              <img
                src={`data:image/jpeg;base64,${course.image}`}
                alt={course.name}
                style={{
                  height: isMobile ? "220px" : "500px",
                  objectFit: "cover",
                }}
              />
            </VideoWrapper>
          )}

          {/* Course title (desktop) */}
          <CourseTitleSection>
            <h2>{course?.name}</h2>
          </CourseTitleSection>

          {/* Now Playing bar */}
          {currentSubFolder && currentVideo && (
            <NowPlayingBar>
              <NowPlayingLabel>{isVideoSelected ? "▶ Now Playing" : "Now Viewing"}</NowPlayingLabel>
              <NowPlayingTitle>
                {currentSubFolder?.name &&
                  `${cleanFileName(currentSubFolder.name)} › ${cleanFileName(
                    currentVideo?.name
                  )}`}
              </NowPlayingTitle>
            </NowPlayingBar>
          )}

          <SubFolderDiv />
        </LeftContainer>

        {/* ── Right: Contents Panel (Udemy Style) ── */}
        <RightContainer>
          <CourseContentHeader>
            <HeaderTitle>Course content</HeaderTitle>
            <HeaderMetaRow>
              <HeaderStats>
                {subFolders.length}{" "}
                {subFolders.length === 1 ? "section" : "sections"}
                {totalLecturesCount > 0 && ` • ${totalLecturesCount} loaded lectures`}
                {totalDurationText && ` • ${totalDurationText} loaded`}
              </HeaderStats>
              {subFolders.length > 0 && (
                <ExpandAllButton onClick={handleToggleAllSections}>
                  {allExpanded ? "Collapse all sections" : "Expand all sections"}
                </ExpandAllButton>
              )}
            </HeaderMetaRow>
          </CourseContentHeader>

          {subFolders &&
            subFolders.map((subFolder, index) => (
              <ContentList
                key={subFolder.id || index}
                subFolder={subFolder}
                isOpen={expandedFolderIds.includes(subFolder.id)}
                onToggle={() => handleToggleFolder(subFolder)}
                videos={folderVideosMap[subFolder.id] || []}
                isLoading={!!folderLoadingMap[subFolder.id]}
                currentVideo={currentVideo}
                handleVideoSelect={handleVideoSelect}
                cleanFileName={cleanFileName}
              />
            ))}
        </RightContainer>
      </Container>
    </>
  );
};

export default VideoPlayer;
