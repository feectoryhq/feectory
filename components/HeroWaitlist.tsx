"use client";
import { useState, useRef, type FormEvent } from "react";
import { toast } from "react-hot-toast";
import { Container, LibraryPreview } from "@/components/landing/Sections";

const HeroWaitlist = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isDisabled, setIsDisabled] = useState(false);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e?.preventDefault();

    setIsLoading(true);
    try {
      const res = await fetch("/api/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      if (!res.ok) {
        const body: { error?: string } = await res.json().catch(() => ({}));
        throw new Error(body.error || "Something went wrong. Please try again.");
      }

      toast.success("Thanks for joining the waitlist!");

      inputRef.current?.blur();
      setEmail("");
      setIsDisabled(true);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Something went wrong. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <section className="growth-hero" id="top">
      <Container>
        <div className="hero-copy">
          <div className="hero-badge">
            <span className="status-dot" /> Early access · Invite only
          </div>
          <h1>
            The agentic content tool{" "}
            <br />
            for <em>app marketing.</em>
          </h1>
          <p>
            Study high-performing ads and posts from top consumer apps, see why
            each one works, and turn the best ideas into your app&rsquo;s next post.
          </p>
          <form
            id="waitlist"
            className="growth-waitlist"
            onSubmit={handleSubmit}
          >
            <label className="sr-only" htmlFor="waitlist-email">
              Email address
            </label>
            <input
              id="waitlist-email"
              ref={inputRef}
              required
              type="email"
              autoComplete="email"
              value={email}
              disabled={isDisabled}
              placeholder="you@yourapp.com"
              onChange={(e) => setEmail(e.target.value)}
            />
            <button disabled={isLoading || isDisabled} type="submit">
              {isLoading
                ? "Joining…"
                : isDisabled
                  ? "You’re on the list ✓"
                  : "Join the waitlist"}
            </button>
          </form>
          <div className="hero-secondary">
            <span aria-live="polite">
              {isDisabled
                ? "We’ll email you when access is ready."
                : "Open source. For indie app builders, growth teams and agencies."}
            </span>
          </div>
        </div>
        <LibraryPreview />
      </Container>
    </section>
  );
};
export default HeroWaitlist;
