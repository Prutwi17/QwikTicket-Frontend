import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { api } from "../lib/api";

const STORAGE_KEY = "qwikticket.city";

interface CityContextValue {
  city: string;
  setCity: (city: string) => void;
  cities: string[];
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

const CityContext = createContext<CityContextValue | null>(null);

function readStoredCity(): string {
  try {
    return localStorage.getItem(STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function CityProvider({ children }: { children: ReactNode }) {
  const [city, setCityState] = useState<string>(readStoredCity);
  const [cities, setCities] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    let cancelled = false;
    api
      .get<string[]>("/api/theatres/cities")
      .then(({ data }) => {
        if (cancelled) return;
        setCities(data);
        // Clear stale stored city if it is no longer among approved cities.
        setCityState((prev) => {
          if (prev && !data.some((c) => c.toLowerCase() === prev.toLowerCase())) {
            try {
              localStorage.removeItem(STORAGE_KEY);
            } catch {
              /* ignore */
            }
            return "";
          }
          return prev;
        });
      })
      .catch(() => {
        /* non-fatal; picker stays usable with "All cities" */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setCity = useCallback((next: string) => {
    setCityState(next);
    try {
      if (next) localStorage.setItem(STORAGE_KEY, next);
      else localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore storage errors */
    }
  }, []);

  return (
    <CityContext.Provider value={{ city, setCity, cities, searchQuery, setSearchQuery }}>
      {children}
    </CityContext.Provider>
  );
}

export function useCity(): CityContextValue {
  const ctx = useContext(CityContext);
  if (!ctx) throw new Error("useCity must be used within CityProvider");
  return ctx;
}
