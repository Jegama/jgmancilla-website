# Jesús Mancilla – Personal CV & AI Portfolio

This website is the personal CV and interactive AI portfolio of **Jesús Mancilla** – Research Scientist and AI Solutions Architect. It showcases my professional experience, machine learning projects, research, and publications. The chat assistant uses these materials to answer questions about my work.

Live site: https://www.jgmancilla.com/

This repository also hosts my [personal workflow skills and pinned Codex Cloud setup](docs/codex-cloud-skills.md).

## 🚀 Features

- **AI Chat Assistant** lets visitors choose a starter question or ask their own, follow up, and open the cited portfolio sections. They can stop a reply, retry a failed question, or clear the conversation after confirmation.
- **Resume**: Detailed work history, technical skills, and education.
- **ML Portfolio**: In-depth descriptions of machine learning and AI projects, with modal dialogs for project details.
- **Research Portfolio**: Summaries of research projects, methodologies, and outcomes.
- **Research Papers**: List of academic publications and contributions.

## 🏆 Representative Work

This site highlights a selection of my most significant projects and research, including:

- **ML Portfolio**: Bridging user experience research and machine learning, my portfolio features user-centric models and solutions. Notable projects include:
  - **AI Knowledge Assistant**: A production-grade LangGraph-based multi-agent RAG system demonstrating evaluation-driven LLM architecture, featuring a Council-of-Three ensemble, ~40% latency reduction, ~33% fewer hallucinations, and a novel library indexing algorithm for knowledge-intensive applications.
  - **Modular Survey Analysis System**: A dynamic, modular system for survey data analysis, including a patent-pending autonomous clustering algorithm for open-ended responses, context-aware logic, and a logic parser for complex survey dependencies.
  - **Customer Support Bot**: An autonomous agent leveraging embeddings and LLMs to improve customer self-service and support efficiency, with comprehensive article indexing and AI-powered response generation.

- **Research Portfolio**: Showcasing research leadership and innovation across multiple domains:
  - **Design Research**: Developed and validated real-world driver stress elicitation techniques using mixed-methods and psychophysiological instrumentation, resulting in a replicable, high-impact methodology for stress research.
  - **User Research**: Benchmarked and improved hardware usability for millions of users through statistical analysis, behavioral logs, and collaborative research, leading to new device metrics and actionable insights.
  - **Research Ops**: Standardized research processes and centralized knowledge sharing, increasing team visibility and impact across organizations through knowledge management systems and progressive tool rollouts.

For more details, see the dedicated sections and project descriptions on the site.

## 🧭 Content sources (single source of truth)

Structured content is defined in TypeScript and drives both the UI and the AI assistant grounding:

- `src/lib/resume-content.ts`: Resume profile, experience, skills, education
- `src/lib/ml-portfolio-content.ts`: ML projects
- `src/lib/research-portfolio-content.ts`: Research projects
- `src/lib/research-papers-content.ts`: Publications list
- `src/lib/about-me-content.ts`: About section copy

The server loads the résumé, ML portfolio, research portfolio and papers through `src/lib/content-data.ts`. Every Gemini request includes all four sources in the system instruction. The About Me copy appears on the home page.

## Local development

Use Node.js 26 LTS and npm 11. The exact Node version is in `.nvmrc`. Fonts ship with the installed packages, so builds work without Google Fonts access.

Run `npm run typecheck` to check the project with TypeScript 7. The script calls the `typescript7` alias directly because both compiler versions provide a `tsc` binary. Keep `typescript` on 6 for the compiler API required by `typescript-eslint`. Next.js also uses that package for its build-time check.

For local checks, set `export GEMINI_API_KEY=local-smoke-only` before building or starting the site. The chat module checks for a key at import time. Playwright simulates browser replies and loads `tests/mock-gemini.cjs` in its test server to exercise the real API route without calling Gemini. Live chat requires a real server-side key and can incur charges. Never commit credentials.

```sh
nvm use
npm ci
npm run dev
```

Open http://localhost:9002. Stop the development server before running the checks.

```sh
npm run lint
npm run typecheck
python3 -B -m unittest discover -s scripts/tests
npm run build
npx playwright install chromium
npm test
npm audit --omit=dev
```

Playwright starts the local production build on port 9302 and tests desktop and mobile layouts. To use an existing Chromium installation, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to its executable path and skip the browser download. Tests block non-local requests.

## 🛠️ Tech Stack

- [Next.js](https://nextjs.org/) (App Router, TypeScript)
- [React](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/)
- [Google Gemini](https://ai.google.dev/)

## 🤖 Chat requests and cost controls

`src/components/home/ai-chat.tsx` sends same-origin JSON to `POST /api/chat`. The request contains a `question` and optionally `conversationHistory` with up to three completed `{ question, answer }` pairs, oldest first. Each question is limited to 500 characters and each previous answer to 1,000. `src/app/api/chat/route.ts` rejects extra fields, including portfolio data, and bodies over 16 KiB.

`src/ai/flows/answer-questions-about-me.ts` instructs Gemini to use history only to interpret follow-ups and cite the portfolio for facts. `src/ai/google-genai.ts` streams the answer with one SDK attempt and a 768-token output limit. The server signals cancellation after 30 seconds or on disconnect. Stopped and failed requests can still incur charges. Retry starts another request.

### Deployment

- Keep `GEMINI_API_KEY` server-side. Use a dedicated project with an enforced provider quota to bound usage across deployments. To pause new chat calls, set `CHAT_DISABLED=1` and redeploy.
- On Vercel, enable system environment variables (`VERCEL` on the server and `NEXT_PUBLIC_VERCEL_ENV` at build time) and OIDC for BotID Basic. The route rejects bots and fails closed if verification fails. Elsewhere, BotID is skipped. Origin checks alone cannot authenticate a visitor.
- `src/app/api/chat/rate-limit.ts` allows 6 attempts per minute and 20 per hour per Vercel IP. Without a trusted Vercel IP, visitors share one limit. Each server process allows at most 100 attempts per rolling 24 hours. Excess requests return HTTP 429 with `Retry-After`. Counters reset on restart and are independent across instances, so they cannot guarantee a spending cap.

## 📄 Resume

- `public\cv-jgmancilla.pdf`: Latest PDF version of my résumé

## 📄 Papers

- [Herrera-Zamora, J. M., Monroy-Rodriguez, J., Garcia-Mancilla, J., & Santana-Mancilla, P. C. (2026). AI-Based Monitoring Devices for the Identification of Circadian Parameters as Digital Predictive Biomarkers of Neurodegenerative Diseases in Older Adults: Systematic Review. JMIR Aging, 9, e83031.](https://doi.org/10.2196/83031)
- [Santana-Mancilla, P. C., Guerrero-Ibáñez, A., Contreras-Castillo, J., García-Mancilla, J., & Anido-Rifón, L. (2025). Sustainable Urban Mobility: Leveraging Generative AI for Symmetry-Aware Traffic Light Optimization. Symmetry, 17(12), 2083.](https://innovacademia.uanl.mx/index.php/revista/article/view/36)
- [Ramos-Rivera, R. E., Santana Mancilla, P. C., Garcia-Mancilla, J., \& Gaytán-Lugo, L. S. (2025). Language models in education: Generative AI to optimize teacher performance analysis. InnovAcademica, 1(2), 74–85.](https://innovacademia.uanl.mx/index.php/revista/article/view/36)
- [Ramos-Rivera, R. E., Garcia-Mancilla, J., Cárdenas-Villa, G. E., & Santana-Mancilla, P. C. (2024). Towards Improving Teacher Performance Assessment through Human-Centered AI-Powered Survey Analysis: An Approach Using Large Language Models (LLM). Avances en Interacción Humano-Computadora, 9(1), 261-264.](https://revistaaihc.mx/index.php/aihc/article/view/181)
- [Baltodano, Sonia, Jesus Garcia-Mancilla, and Wendy Ju. "Eliciting Driver Stress Using Naturalistic Driving Scenarios on Real Roads." In Proceedings of the 10th International Conference on Automotive User Interfaces and Interactive Vehicular Applications, pp. 298-309. ACM, 2018.](https://dl.acm.org/authorize?N668220)
- [Currano, Rebecca, So Yeon Park, Lawrence Domingo, Jesus Garcia-Mancilla, Pedro C. Santana-Mancilla, Victor M. Gonzalez, and Wendy Ju. "¡Vamos!: Observations of Pedestrian Interactions with Driverless Cars in Mexico." In Proceedings of the 10th International Conference on Automotive User Interfaces and Interactive Vehicular Applications, pp. 210-220. ACM, 2018.](https://dl.acm.org/authorize?N668239)
- [J. Garcia-Mancilla, J. E. Ramirez-Marquez, C. Lipizzi, G. T. Vesonder, and V. M. Gonzalez, “Characterizing negative sentiments in at-risk populations via crowd computing: a computational social science approach,” International Journal of Data Science and Analytics, Jun. 2018.](https://link.springer.com/article/10.1007/s41060-018-0135-9)
- [Garcia-Mancilla J., Martinez V.R., Gonzalez V.M., Fajardo A.F. (2016) Social Influence and Emotional State While Shopping. In: Nah FH., Tan CH. (eds) HCI in Business, Government, and Organizations: eCommerce and Innovation. HCIBGO 2016. Lecture Notes in Computer Science, vol 9751. Springer, Cham.](https://link.springer.com/chapter/10.1007/978-3-319-39396-4_35)
- [Garcia-Mancilla J., Gonzalez V.M. (2016) Stress Quantification Using a Wearable Device for Daily Feedback to Improve Stress Management. In: Zheng X., Zeng D., Chen H., Leischow S. (eds) Smart Health. Lecture Notes in Computer Science, vol 9545. Springer, Cham.](https://link.springer.com/chapter/10.1007/978-3-319-29175-8_19)
- [L. Ferrer, J. Garcia-Mancilla, V. M. Gonzalez, S. Bermudez, P. Bleier and C. Prieto, "Using augmented reality in urban context: Georeferenced system for business localization using Google Glass," 2015 IEEE First International Smart Cities Conference (ISC2), Guadalajara, 2015, pp. 1-6. doi: 10.1109/ISC2.2015.7366157.](https://ieeexplore.ieee.org/abstract/document/7366157)
- [González V.M., García J., Muro B. (2015) Searching for Information: Comparing Text vs. Visual Search with Newspapers Websites. In: Yamamoto S. (eds) Human Interface and the Management of Information. Information and Knowledge Design. HIMI 2015. Lecture Notes in Computer Science, vol 9172. Springer, Cham.](https://link.springer.com/chapter/10.1007/978-3-319-20612-7_17)
- Montes R., Garcia-Mancilla J. (2015), Programas psicoeducativos para el autocontrol de la diabetes de corte cognitivo-conductual In G. Solano, A. Del Castillo, R. M. E. Guzman, M. Garcia, A. Romero (Ed.), Diabetes y Educacion, de la teoria a la practica (119-146). Ciudad de Mexico: Planeacion y Servicio Editorial S.A.
- Garcia-Mancilla J., Montes-Delgado R., Santana-Mancilla P. Quality of Life (QoL) and self-efficacy on elderly with diabetes mellitus type 2: Study in the Mexican State of Colima. Rendez-Vous 2012, Thunder Bay, Canada, Octubre 2012.
- Montes R., Garcia-Mancilla J., Oropeza-Tena R. Self-control techniques for the right management of diabetes mellitus type 2 (DM2) in adults. Rendez-Vous 2012, Thunder Bay, Canada, Octubre 2012.
- Garcia-Mancilla, J., Rodriguez-Morrill, E. I. y Velasco-Alcazar, C. C. (2011). Análisis de contenidos sobre adultos mayores en las currículas de la Universidad de Colima. Universidad de Colima: Colima, México.
