import type { Metadata } from "next";
import { CueWiseApp } from "@/components/CueWiseApp";

export const metadata: Metadata = {
  title: "Workspace",
  robots: {
    index: false,
    follow: false,
  },
};

export default function AppWorkspacePage() {
  return <CueWiseApp />;
}
