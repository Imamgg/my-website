"use client";

import { useState, useEffect } from "react";
import { Send, User, Mail, MessageCircle } from "lucide-react";
import emailjs from "@emailjs/browser";
import { toast } from "sonner";
import { GlassActionButton, GlassCard } from "@/components/liquid-glass";
import { GlassInput } from "@/components/liquid-glass/glass-input";

interface FormData {
  name: string;
  email: string;
  message: string;
}

interface ContactFormProps {
  onSubmit: (data: FormData) => void;
}

const ContactForm = ({ onSubmit }: ContactFormProps) => {
  const [formData, setFormData] = useState<FormData>({
    name: "",
    email: "",
    message: "",
  });

  const [errors, setErrors] = useState<{ [key: string]: string }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY) {
      emailjs.init(process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY);
    }
  }, []);

  const updateField = (name: keyof FormData, value: string) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: "" }));
    }
    if (errors.submit) {
      setErrors((prev) => ({ ...prev, submit: "" }));
    }
  };

  const validateForm = () => {
    const newErrors: { [key: string]: string } = {};

    if (!formData.name.trim()) newErrors.name = "Name is required";
    if (!formData.email.trim()) newErrors.email = "Email is required";
    else if (!/\S+@\S+\.\S+/.test(formData.email))
      newErrors.email = "Please enter a valid email";
    if (!formData.message.trim()) newErrors.message = "Message is required";
    else if (formData.message.length < 10)
      newErrors.message = "Message must be at least 10 characters";

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const sendEmailAction = async () => {
    if (!validateForm()) {
      throw new Error("Validation failed");
    }

    setIsSubmitting(true);

    try {
      if (
        !process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID ||
        !process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID
      ) {
        throw new Error("EmailJS configuration is missing");
      }

      const templateParams = {
        name: formData.name,
        email: formData.email,
        message: formData.message,
      };

      emailjs.init("IWbJi61y2ImX6-lKU");
      await emailjs.send(
        process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
        process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
        templateParams
      );

      setErrors({});
      onSubmit(formData);
      setFormData({ name: "", email: "", message: "" });
    } catch (error) {
      if ((error as Error).message !== "Validation failed") {
        console.error("Failed to send email:", error);
        toast.error("Failed to send message", {
          description: "Please try again or contact me directly.",
          duration: 5000,
        });
        setErrors({ submit: "Failed to send message. Please try again." });
      }
      throw error;
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <form
        onSubmit={(e) => e.preventDefault()}
        className="space-y-5"
        noValidate
      >
        {/* Name & Email row with Liquid Glass inputs */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="contact-name"
              className="text-xs font-medium opacity-70 uppercase tracking-wider mb-2 flex items-center gap-1.5"
            >
              <User size={12} />
              Name
            </label>
            <GlassInput
              id="contact-name"
              type="text"
              name="name"
              size="lg"
              start={<User size={15} className="opacity-60" />}
              value={formData.name}
              onValueChange={(val) => updateField("name", val)}
              placeholder="Your name"
              clearLabel="Clear name"
              disabled={isSubmitting}
              className="w-full"
            />
            {errors.name && (
              <p className="text-red-500 text-xs mt-1.5">{errors.name}</p>
            )}
          </div>

          <div>
            <label
              htmlFor="contact-email"
              className="text-xs font-medium opacity-70 uppercase tracking-wider mb-2 flex items-center gap-1.5"
            >
              <Mail size={12} />
              Email
            </label>
            <GlassInput
              id="contact-email"
              type="email"
              name="email"
              size="lg"
              start={<Mail size={15} className="opacity-60" />}
              value={formData.email}
              onValueChange={(val) => updateField("email", val)}
              placeholder="mail@example.com"
              clearLabel="Clear email"
              disabled={isSubmitting}
              className="w-full"
            />
            {errors.email && (
              <p className="text-red-500 text-xs mt-1.5">{errors.email}</p>
            )}
          </div>
        </div>

        {/* Message field inside matching Liquid Glass frame */}
        <div>
          <label
            htmlFor="contact-message"
            className="text-xs font-medium opacity-70 uppercase tracking-wider mb-2 flex items-center gap-1.5"
          >
            <MessageCircle size={12} />
            Message
          </label>
          <GlassCard
            tint={0.72}
            blur={3.5}
            className={`rounded-2xl p-0 ${
              errors.message ? "ring-1 ring-red-500/70" : ""
            }`}
          >
            <textarea
              id="contact-message"
              name="message"
              value={formData.message}
              onChange={(e) => updateField("message", e.target.value)}
              rows={5}
              maxLength={500}
              className="w-full px-4 py-3.5 bg-transparent rounded-2xl text-sm placeholder:opacity-55 outline-none resize-none"
              placeholder="Tell me about your project, idea, or just say hi..."
              disabled={isSubmitting}
            />
          </GlassCard>
          <div className="flex justify-between items-center mt-1.5">
            {errors.message ? (
              <p className="text-red-500 text-xs">{errors.message}</p>
            ) : (
              <div />
            )}
            <span className="text-[11px] font-mono opacity-60">
              {formData.message.length}/500
            </span>
          </div>
        </div>

        {/* Liquid Glass Melting-Droplet Action Submit Button */}
        <div className="pt-1 flex justify-end">
          <GlassActionButton
            aria-label="Send Message"
            material="tinted"
            size="lg"
            className="bg-brand text-white"
            pendingLabel="Sending"
            successLabel="Message Sent"
            errorLabel="Check Fields"
            resetAfter={3000}
            icon={<Send />}
            onAction={sendEmailAction}
            disabled={isSubmitting}
          >
            Send Message
          </GlassActionButton>
        </div>
      </form>
    </div>
  );
};

export default ContactForm;
