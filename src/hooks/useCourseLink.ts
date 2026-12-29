import { useEffect, useRef } from "react";
import { parseCourseLink, type CourseLink } from "../domain/courseLink";

/** Reports a course link on arrival, and when one is opened while the app is already running. */
export function useCourseLink(onLink: (link: CourseLink) => void): void {
  const onLinkRef = useRef(onLink);
  useEffect(() => {
    onLinkRef.current = onLink;
  });

  useEffect(() => {
    function readLink() {
      const link = parseCourseLink(window.location.hash);
      if (!link) return;
      // Cleared at once, so a reload does not fill the form again.
      window.history.replaceState(
        window.history.state,
        "",
        window.location.pathname + window.location.search,
      );
      onLinkRef.current(link);
    }
    readLink();
    window.addEventListener("hashchange", readLink);
    return () => window.removeEventListener("hashchange", readLink);
  }, []);
}
