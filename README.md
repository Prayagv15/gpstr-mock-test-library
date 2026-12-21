# GPSTR Mock Test Library

Separate React + Vite frontend starter for the GPSTR Paper 1 library.

## Included
- Paper 1 landing page
- Sectional and full-length navigation
- Seven sectional subjects including General Kannada
- Full-length category excludes General Kannada
- Admin upload form for question PDF and answer-key/explanations PDF
- CBT + PDF practice choice
- Responsive layout

## Run
```bash
npm install
npm run dev
```

## Current limitation
This is a frontend prototype. Uploaded PDFs are held in browser memory for the current session only; they are not persisted or shared with other users. Admin authentication, durable storage, database publishing, and the CBT hand-off must be connected before public use. The existing CBT portal is not included or modified.
