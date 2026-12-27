# SocioSmart Frontend Development Standards

Follow these rules consistently across every page, component, and PR.

## 1. Code Structure & Architecture
- Follow a clean, modular, scalable folder structure.
- Use reusable components wherever possible.
- Keep components small and focused on a single responsibility.
- Separate UI components, business logic, API calls, and utilities.
- Avoid unnecessary code duplication.
- Use meaningful and consistent file and folder names.
- Remove unused components, imports, variables, and code.

## 2. Coding Standards
- Follow consistent coding conventions and naming.
- Prefer `const` over `let`; never use `var`.
- Avoid hardcoding values; use constants or configuration files.
- Keep logic readable and avoid deeply nested conditions.
- Add comments only when logic is not self-explanatory.

## 3. UI/UX & Design Consistency
- Maintain consistent spacing, typography, colors, and layouts using the centralized theme in `src/app/globals.css`.
- Ensure consistent button, input, modal, and card styles.
- Always include loading (full shimmering skeleton — no partial static text), success, empty, and error states.
- Provide clear user feedback for all actions.

## 4. Responsive Design
- Every page must support mobile, tablet, laptop, and desktop viewports.
- Use Flexbox and CSS Grid; avoid fixed widths/heights unless necessary.
- Prevent horizontal scrolling on smaller screens.

## 5. Component Development
- Build reusable, configurable components; avoid prop drilling and duplicate UI elements.
- Optimize with `React.memo`, `useMemo`, and `useCallback` where helpful.
- Do not mix API logic directly into presentational UI when avoidable.

## 6. API & Data Handling
- Use TanStack Query (`useQuery`) for cached fetching and avoiding duplicate requests.
- Handle success, failure, null, and empty values safely.
- Never expose secrets in frontend code; use environment variables.
- Use pagination/lazy loading for large datasets.

## 7. Performance Optimization
- Optimize images and lazy-load heavy components when appropriate.
- Avoid unnecessary dependencies, re-renders, and large DOM structures.
- Remove unused CSS and JavaScript.

## 8. Security Practices
- Never store credentials in frontend code or expose tokens/keys in URLs.
- Always use `method="post"` and validate/sanitize untrusted input.
- Follow secure authentication and authorization flows.

## 9. Forms & Validation
- Validate all required fields, emails, phone numbers, and formats.
- Display clear validation messages and prevent duplicate submissions.
- Keep forms keyboard accessible.

## 10. Accessibility
- Use semantic HTML, proper `<label>` elements, alt text, and visible focus indicators.
- Maintain sufficient color contrast; do not rely solely on color.
- Use ARIA attributes appropriately.

## 11. Error Handling & Debugging
- Zero console errors or warnings.
- Use Next.js Error Boundaries (`error.tsx`) and friendly user messages.
- Remove debugging statements before committing.

## 12. Testing & Quality Assurance
- Run `eslint` and `tsc --noEmit` before pushing.
- Verify API integration, form validation, loading/empty/error states, navigation, and responsiveness.

## 13. Strict Rules — Never Do This
- Never copy-paste code unnecessarily or put the whole app in one component.
- Never hardcode API URLs, credentials, or configuration values.
- Never ignore console errors/warnings or leave unjustified TODOs/commented code.
- Never use `!important` unnecessarily or random CSS values outside the design system.
- Never skip responsive design, push untested code, or install unnecessary npm packages.
