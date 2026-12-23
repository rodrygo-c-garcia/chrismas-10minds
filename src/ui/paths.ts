/** Address of a file in public/, also when the site lives in a folder such as /chrismas-10minds/. */
export const publicFile = (name: string) => `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${name}`;
