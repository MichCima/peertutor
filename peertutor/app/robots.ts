import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/tutors"],
      disallow: ["/api/", "/bookings", "/dashboard", "/profile", "/pay/"],
    },
  };
}
