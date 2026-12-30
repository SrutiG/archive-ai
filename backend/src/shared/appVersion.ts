/** The commit that is running, which tells which instructions the AI had. Unknown outside Render. */
export const getAppVersion = (): string | undefined => process.env.RENDER_GIT_COMMIT;
