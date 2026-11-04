import React from "react";
import { createRoot } from "react-dom/client";
import { MemoryRouter } from "react-router-dom";
import FrontendRoadmapPage from "./features/roadmaps/pages/catalog/roles/FrontendRoadmapPage";
import "./index.css";
createRoot(document.getElementById("root")!).render(<React.StrictMode><MemoryRouter><FrontendRoadmapPage onBack={() => undefined} onSelectRoadmap={() => undefined} /></MemoryRouter></React.StrictMode>);
