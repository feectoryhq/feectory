import axios, { type AxiosError } from "axios";
import { toast } from "react-hot-toast";
import { redirect } from "next/navigation";
import config from "@/config";

// Client for our own API routes (app/api). Responses resolve to the body, and
// errors are shown as a toast before the promise rejects.
const apiClient = axios.create({
  baseURL: "/api",
});

apiClient.interceptors.response.use(
  function (response) {
    return response.data;
  },
  function (error: AxiosError<{ error?: unknown }>) {
    let message: unknown = "";

    if (error.response?.status === 401) {
      // Not signed in: ask the user to log in again.
      toast.error("Please login");
      redirect(config.auth.loginUrl);
    } else if (error.response?.status === 403) {
      // Signed in but not allowed to use this feature.
      message = "Pick a plan to use this feature";
    } else {
      message =
        error?.response?.data?.error || error.message || error.toString();
    }

    error.message =
      typeof message === "string" ? message : JSON.stringify(message);

    console.error(error.message);

    if (error.message) {
      toast.error(error.message);
    } else {
      toast.error("something went wrong...");
    }
    return Promise.reject(error);
  }
);

export default apiClient;
