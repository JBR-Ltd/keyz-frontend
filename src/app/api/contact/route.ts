import { proxyAuthenticatedRequest } from "@/app/api/_authenticatedProxy";

/** The public contact form. Anyone can send it; the backend limits how often. */
export async function POST(request: Request): Promise<Response> {
  return proxyAuthenticatedRequest({
    allowAnonymous: true,
    backendPath: "/api/contact",
    method: "POST",
    request,
  });
}
