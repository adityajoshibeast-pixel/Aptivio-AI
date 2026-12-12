import { z } from "zod";

export const signupSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(2, "Full name must be at least 2 characters.")
      .max(80, "Full name must be under 80 characters."),
    email: z
      .string()
      .trim()
      .min(1, "Email address is required.")
      .email("Please enter a valid email address."),
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number.")
      .regex(/[^A-Za-z0-9]/, "Include at least one special character."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
    country: z.string().min(1, "Please select your country."),
    city: z
      .string()
      .trim()
      .min(2, "City must be at least 2 characters.")
      .max(60, "City name is too long."),
    ageRange: z.enum(["13-17", "18-24", "25-34", "35-44", "45-54", "55+"], {
      error: "Please select your age range.",
    }),
    phoneNumber: z
      .string()
      .trim()
      .optional()
      .refine(
        (val) => !val || /^[+\d\s()-]{7,20}$/.test(val),
        "Please enter a valid phone number or leave it blank."
      ),
    guardianConsent: z.boolean().optional(),
    acceptTerms: z.boolean().refine((val) => val === true, {
      message: "You must accept the Terms of Service and Privacy Policy.",
    }),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  })
  .refine(
    (data) => {
      if (data.ageRange === "13-17") {
        return data.guardianConsent === true;
      }
      return true;
    },
    {
      message:
        "Parent or guardian consent confirmation is required for users aged 13–17.",
      path: ["guardianConsent"],
    }
  );

export type SignupFormValues = z.infer<typeof signupSchema>;

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email address is required.")
    .email("Please enter a valid email address."),
  password: z
    .string()
    .min(1, "Password is required.")
    .min(6, "Password must be at least 6 characters."),
  rememberMe: z.boolean(),
});

export type LoginFormValues = z.infer<typeof loginSchema>;

export const resetPasswordSchema = z
  .object({
    password: z
      .string()
      .min(8, "Password must be at least 8 characters.")
      .regex(/[A-Z]/, "Include at least one uppercase letter.")
      .regex(/[a-z]/, "Include at least one lowercase letter.")
      .regex(/[0-9]/, "Include at least one number.")
      .regex(/[^A-Za-z0-9]/, "Include at least one special character."),
    confirmPassword: z.string().min(1, "Please confirm your password."),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: "Passwords do not match.",
    path: ["confirmPassword"],
  });

export type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4;
  label: "Too weak" | "Weak" | "Fair" | "Strong" | "Very strong";
  colorClass: string;
}

export function evaluatePasswordStrength(password: string): PasswordStrength {
  if (!password) {
    return { score: 0, label: "Too weak", colorClass: "bg-slate-200" };
  }
  let checks = 0;
  if (password.length >= 8) checks++;
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) checks++;
  if (/[0-9]/.test(password)) checks++;
  if (/[^A-Za-z0-9]/.test(password)) checks++;

  if (checks <= 1) {
    return { score: 1, label: "Weak", colorClass: "bg-red-500" };
  }
  if (checks === 2) {
    return { score: 2, label: "Fair", colorClass: "bg-amber-500" };
  }
  if (checks === 3) {
    return { score: 3, label: "Strong", colorClass: "bg-[#38BDF8]" };
  }
  return { score: 4, label: "Very strong", colorClass: "bg-[#7557E8]" };
}
