# Moviemate

This project was generated using [Angular CLI](https://github.com/angular/angular-cli) version 22.3.1.

## Development server

MovieMate calls TMDB through the same-origin `/api/tmdb` path. Production uses the Vercel function in [api/tmdb/[...path].ts](./api/tmdb/[...path].ts). Angular development proxies that path to a small local Node server, so the browser never receives the TMDB token.

In PowerShell, set the token only in the current shell and start the local API proxy:

```powershell
$env:TMDB_READ_ACCESS_TOKEN = "your TMDB Read Access Token"
npm run api:dev
```

In a second terminal, from the project directory, start Angular:

```bash
npm start
```

Once the server is running, open your browser and navigate to `http://localhost:4200/`. The application will automatically reload whenever you modify any of the source files.

The local proxy listens on `http://localhost:8787`; [proxy.conf.json](./proxy.conf.json) forwards only development requests from Angular to it. Do not put the token in `src/`, `public/`, Angular environment files, or committed shell scripts.

## Vercel deployment

Create a Vercel Project Environment Variable named `TMDB_READ_ACCESS_TOKEN` for the environments where MovieMate runs, then redeploy. The value is read only by the serverless function and is never returned to the Angular application. No Vercel settings are changed automatically by this repository.

## Code scaffolding

Angular CLI includes powerful code scaffolding tools. To generate a new component, run:

```bash
ng generate component component-name
```

For a complete list of available schematics (such as `components`, `directives`, or `pipes`), run:

```bash
ng generate --help
```

## Building

To build the project run:

```bash
ng build
```

This will compile your project and store the build artifacts in the `dist/` directory. By default, the production build optimizes your application for performance and speed.

## Running unit tests

To execute unit tests with the [Vitest](https://vitest.dev/) test runner, use the following command:

```bash
ng test
```

## Running end-to-end tests

For end-to-end (e2e) testing, run:

```bash
ng e2e
```

Angular CLI does not come with an end-to-end testing framework by default. You can choose one that suits your needs.

## Additional Resources

For more information on using the Angular CLI, including detailed command references, visit the [Angular CLI Overview and Command Reference](https://angular.dev/tools/cli) page.
