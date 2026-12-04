import SessionRestore from "./Component/SessionRestore";
/* eslint-disable react-hooks/exhaustive-deps */
import { BrowserRouter as Router, Navigate, Route, Routes } from "react-router-dom";
import { AppContainer } from "./Component/CoursePlayer/styled.components";
import WelcomePage from "./Pages/WelcomePage/WelcomePage";
import VideoPlayer from "./Component/CoursePlayer/CourseEntry";
import { ThemeProvider } from "styled-components";
import { darkTheme, lightTheme } from "./utils/theme";
import { useSelector } from "react-redux";
import { Toaster } from "react-hot-toast";

export const Routers = () => {
  const { themeDark } = useSelector((s) => s.theme);
  return (
    <ThemeProvider theme={themeDark ? darkTheme : lightTheme}>
      <Toaster position="top-center" />
      <Router>
        <AppContainer>
          <SessionRestore />
          <Routes>
            <Route path="/" element={<WelcomePage />} />
            <Route path="/course" element={<VideoPlayer />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AppContainer>
      </Router>
    </ThemeProvider>
  );
};
