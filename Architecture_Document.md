# System Architecture Document

## Overview
This document outlines the architecture for the Agentic AI Trend Intelligence System. The objective of this system is to autonomously scrape, process, and structure intelligence regarding industry and brand trends using a multi-agent orchestration pattern. 

The architecture is explicitly decoupled into three primary layers to ensure scalability, maintainability, and clear separation of concerns:
1. **Frontend**: Next.js 16 (React)
2. **Backend**: FastAPI (Python) & LangGraph
3. **Database**: MongoDB Atlas

---

## 1. Agentic Orchestration Layer (LangGraph)
At the core of the backend is the agentic engine, orchestrated using **LangGraph**. We opted for a graph-based state machine rather than a linear chain or a single massive LLM prompt to ensure the system is deterministic, fault-tolerant, and easily auditable.

The pipeline resembles a "Map-Reduce" style flow consisting of five distinct agents:

*   **Agent 1 (Query Planner)**: Translates the user's natural language parameters (Industry, Brands, Geography, Timebox) into strict, character-limited boolean queries optimized for external APIs (GNews and Tavily).
*   **Agent 2 (Data Fetcher)**: Executes the API calls. It acts as the "Map" phase, asynchronously collecting massive volumes of noisy HTML and JSON web data.
*   **Agent 3 (Gatekeeper / Extractor)**: This is the critical filtering node. It receives the raw data and acts as a strict fact-checker. It relies on constrained local prompt rules to extract only explicitly stated business moves, physically rejecting any data point that lacks a verifiable source URL within the dataset.
*   **Agent 4 (Scoring Analyst)**: Represents the "Reduce" phase. It aggregates the validated facts from Agent 3, clusters them into distinct trends, and calculates custom Momentum and Confidence scores based on data metadata (dates and URL counts).
*   **Agent 5 (Strategist)**: Transforms the final JSON arrays into a heavily structured, executive-ready Markdown report.

---

## 2. API & Communication Layer (FastAPI)
The backend is built leveraging **FastAPI** to provide a highly concurrent, stateless HTTP API. 

*   **Stateless Execution**: The FastAPI server does not hold LangGraph state in memory across requests. Every time a user initiates a scan, a localized thread is spun up. This means the backend is horizontally scalable; we can deploy multiple instances of the server behind a load balancer without sticky sessions.
*   **Server-Sent Events (SSE)**: Traditional HTTP requests (Request -> Wait -> Response) are fundamentally broken for long-running AI tasks. To solve this, we implemented Server-Sent Events via `StreamingResponse`. As LangGraph traverses each node, FastAPI instantly emits a `data: { ... }` packet down the open TCP connection. This provides the frontend with real-time UI updates (the "thinking" UI) without heavy web socket configuration.

---

## 3. Data Persistence Layer (MongoDB)
We selected **MongoDB Atlas** as the database cluster, utilizing the `motor_asyncio` driver in Python.
*   **Document-Oriented**: Because the pipeline generates vastly different shapes of data (nested JSON arrays, raw text, Markdown strings), a NoSQL document database is the optimal choice. It avoids the rigidity and heavy migration requirements of SQL schemas.
*   **Asynchronous I/O**: Saving massive 50,000+ token payloads to a database can block the Python event loop. By using `motor`, the database insertions are completely non-blocking. Database writes occur only at the very end of the workflow execution, firing a single payload containing the input parameters, complete agent run logs, and the final extracted report.

---

## 4. Frontend Client Layer (Next.js)
The frontend is a lightweight **Next.js** application serving as the control dashboard.
*   **Tailwind CSS & Componentization**: The UI is built with a focus on a clean, modern SaaS aesthetic, utilizing Tailwind CSS.
*   **Real-time Parsing**: Because the backend streams data via SSE, the frontend maintains a React state array (`logs`). It decodes the incoming packets and triggers micro-animations (checkmarks, loading spinners) to maintain absolute transparency for the user on what the AI is currently doing.
*   **Custom AST Rendering**: To present the final output, we bypass standard dangerous HTML rendering and use `react-markdown` with specific AST component overrides. This physically forces the LLM's raw markdown strings into strictly spaced, beautifully formatted HTML typography (Clickable links, hierarchical fonts, and custom list markers) ensuring a premium read experience for the end-user.
