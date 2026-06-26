import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api.js";

export function useCurrentUser() {
  return useQuery(api.users.getCurrentUserQuery, {});
}

export function useUserRole() {
  const user = useCurrentUser();
  return {
    user,
    isAdmin: user?.role === "admin",
    isVendor: user?.role === "vendor",
    isBusinessBuyer: user?.role === "business_buyer",
    isConsumer: user?.role === "consumer",
    isBuyer: user?.role === "business_buyer" || user?.role === "consumer",
  };
}
