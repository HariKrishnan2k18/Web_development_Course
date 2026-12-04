import { render, fireEvent, act } from "@testing-library/react";
import { Provider } from "react-redux";
import { configureStore } from "@reduxjs/toolkit";
import reducer from "../../data/CurrentCourse";
import useLearningProgress, { waitForLearningSaves } from "./useLearningProgress";
function Player() {
  const p = useLearningProgress({
    userId: "1",
    courseId: "course_root_123",
    file: {
      id: "video_file_123",
      mimeType: "video/mp4"
    },
    initialPosition: 755
  });
  return <><video data-testid="video" ref={p.videoRef} onLoadedMetadata={p.onLoadedMetadata} onTimeUpdate={p.onTimeUpdate} onPause={p.onPause} onSeeked={p.onSeeked} /><span>{p.status}</span></>;
}
const mount = () => render(<Provider store={configureStore({
  reducer: {
    currentCourse: reducer
  }
})}><Player /></Provider>);
beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true
  });
  if (!AbortSignal.timeout) AbortSignal.timeout = () => new AbortController().signal;
});
afterEach(() => jest.restoreAllMocks());
test("resumes at 12:35 and saves a paused timestamp with credentials", async () => {
  const view = mount();
  const video = view.getByTestId("video");
  Object.defineProperty(video, "duration", {
    value: 1800,
    configurable: true
  });
  fireEvent.loadedMetadata(video);
  expect(video.currentTime).toBe(755);
  video.currentTime = 801.25;
  fireEvent.pause(video);
  await act(async () => {
    await waitForLearningSaves();
  });
  expect(fetch).toHaveBeenCalledWith(expect.stringContaining("/users/me/learning/course_root_123/progress"), expect.objectContaining({
    credentials: "include",
    method: "PATCH"
  }));
  expect(JSON.parse(fetch.mock.calls[0][1].body).position).toBe(801.25);
  expect(view.getByText("Progress saved")).toBeInTheDocument();
  view.unmount();
});
test("leaving the player flushes the latest sample after its video ref is detached", async () => {
  const view = mount();
  const video = view.getByTestId("video");
  Object.defineProperty(video, "duration", {
    value: 1800,
    configurable: true
  });
  fireEvent.loadedMetadata(video);
  video.currentTime = 800;
  fireEvent.timeUpdate(video);
  await act(async () => {
    await waitForLearningSaves();
  });
  video.currentTime = 805;
  fireEvent.timeUpdate(video);
  view.unmount();
  await act(async () => {
    await waitForLearningSaves();
  });
  const calls = fetch.mock.calls;
  expect(JSON.parse(calls[calls.length - 1][1].body).position).toBe(805);
});
test("failed saves are visible and can be retried", async () => {
  fetch.mockResolvedValueOnce({
    ok: false
  });
  const view = mount();
  const video = view.getByTestId("video");
  Object.defineProperty(video, "duration", {
    value: 1800,
    configurable: true
  });
  fireEvent.loadedMetadata(video);
  video.currentTime = 760;
  fireEvent.pause(video);
  await act(async () => {
    await waitForLearningSaves();
  });
  expect(view.getByText(/Progress not saved/)).toBeInTheDocument();
  fireEvent.pause(video);
  await act(async () => {
    await waitForLearningSaves();
  });
  expect(view.getByText("Progress saved")).toBeInTheDocument();
  view.unmount();
});
