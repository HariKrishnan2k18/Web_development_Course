import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  course: {},
  user: {},
  loadingUser: false,
  loadingRegister: true,
  errorUser: "",
  loadingCourseDetails: false,
  courseDetails: [],
  errorCourseDetails: "",
};

const subFolderSlice = createSlice({
  name: "currentCourse",
  initialState,
  reducers: {
    rememberProgress: (state, action) => {
      const {userId, courseId, video, folder, position, duration} = action.payload;
      if(String(state.user?.id)!==String(userId))return;
      const course=state.user.courses?.find(c=>String(c.id)===String(courseId));
      if(!course)return;
      course.videoProgress = course.videoProgress || {};
      course.videoProgress[video.id]={position,duration,updatedAt:new Date().toISOString()};
      course.current_video=video;if(folder)course.current_folder=folder;
      course.lastPlayedAt=new Date().toISOString();
    },
    resetUser: () => initialState,
    clearUser: (state) => {
      state.user = {};
      state.loadingUser = false;
      state.errorUser = "";
    },
    loadCourseDetails: (state, action) => {
      state.loadingCourseDetails = true;
    },
    storeCourseDetails: (state, action) => {
      state.loadingCourseDetails = false;
      state.courseDetails = action.payload;

    },
    errorCourse: (state, action) => {
      state.loadingCourseDetails = false;
      state.errorCourseDetails = "API Failure";
    },
    loadUser: (state, action) => {
      state.loadingUser = true;
      state.errorUser = "";
    },
    loadUserRegister: (state, action) => {
      state.loadingRegister = true;
    },
    storeUser: (state, action) => {
      state.loadingUser = false;
      state.loadingRegister = false;
      state.user = action.payload;
    },
    storeCourse: (state, action) => {
      state.course = action.payload;
    },
    errorUser: (state, action) => {
      state.loadingUser = false;
      state.loadingRegister = false;
      state.errorUser = "API Failure";
    },
  },
});

export const {
  rememberProgress,
  storeCourse,
  storeUser,
  errorUser,
  loadUser,
  resetUser,
  clearUser,
  loadUserRegister,
  loadCourseDetails,
  storeCourseDetails,
  errorCourse,
} = subFolderSlice.actions;

export default subFolderSlice.reducer;
