export default async (req: Request) => {
  const reportUrl = new URL('/api/report-weekly?direct=1', req.url);
  return Response.redirect(reportUrl, 302);
};