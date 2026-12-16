"use client";

import { useEffect, useState } from "react";

type DashboardGreetingProps = {
  firstName: string;
};

export default function DashboardGreeting({
  firstName,
}: DashboardGreetingProps) {
  const [greeting, setGreeting] = useState("Good morning");

  useEffect(() => {
    const updateGreeting = () => {
      const hour = new Date().getHours();

      if (hour < 12) {
        setGreeting("Good morning");
      } else if (hour < 17) {
        setGreeting("Good afternoon");
      } else {
        setGreeting("Good evening");
      }
    };

    updateGreeting();

    const timer = window.setInterval(updateGreeting, 60 * 1000);

    return () => window.clearInterval(timer);
  }, []);

  return (
    <span>
      {greeting}, {firstName} 👋
    </span>
  );
}
