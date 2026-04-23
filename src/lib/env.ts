export const IS_DEMO_MODE =
  !process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ||
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY.startsWith("pk_test_demo") ||
  process.env.NEXT_PUBLIC_DEMO_MODE === "1";
