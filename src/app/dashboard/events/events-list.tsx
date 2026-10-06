"use client";

import { useState } from "react";
import Link from "next/link";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EventActionButtons } from "@/components/events/event-action-buttons";
import {
  Calendar,
  Search,
  Plus,
  MapPin,
  Globe,
  Clock,
  ArrowRight,
  Filter,
} from "lucide-react";

interface EventItem {
  id: string;
  name: string;
  description: string | null;
  status: "DRAFT" | "PUBLISHED" | "COMPLETED" | "CANCELLED";
  mode: "IN_PERSON" | "ONLINE" | "HYBRID";
  startsAt: string | null;
  venueName: string | null;
  address: string | null;
  totalBudgetPaise: number | null;
  category: {
    name: string;
  };
  createdAt: string;
  updatedAt: string;
}

interface EventsListProps {
  events: EventItem[];
}

export function EventsList({ events }: EventsListProps) {
  const [searchTerm, setSearchTerm] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("ALL");

  const filteredEvents = events.filter((ev) => {
    const matchesSearch = ev.name.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesStatus = statusFilter === "ALL" || ev.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  function getStatusBadge(status: string) {
    switch (status) {
      case "PUBLISHED":
        return <Badge className="bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 hover:bg-emerald-500/20">Published</Badge>;
      case "DRAFT":
        return <Badge variant="secondary">Draft</Badge>;
      case "CANCELLED":
        return <Badge variant="destructive">Cancelled</Badge>;
      case "COMPLETED":
        return <Badge className="bg-blue-500/15 text-blue-600 dark:text-blue-400 hover:bg-blue-500/20">Completed</Badge>;
      default:
        return <Badge variant="outline">{status}</Badge>;
    }
  }

  return (
    <div className="space-y-6">
      {/* Search and Filters Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input
            placeholder="Search events by name..."
            className="pl-9"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>

        {/* Status Filters */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <Filter className="h-4 w-4 text-muted-foreground mr-1 hidden sm:inline" />
          {["ALL", "DRAFT", "PUBLISHED", "CANCELLED"].map((status) => {
            const isSelected = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-all ${
                  isSelected
                    ? "bg-primary text-primary-foreground font-semibold shadow-xs"
                    : "bg-muted text-muted-foreground hover:text-foreground"
                }`}
              >
                {status === "ALL" ? "All Statuses" : status.charAt(0) + status.slice(1).toLowerCase()}
              </button>
            );
          })}
        </div>
      </div>

      {/* Events Grid or Empty State */}
      {filteredEvents.length === 0 ? (
        <Card className="border-dashed border-2 text-center p-12">
          <CardHeader className="space-y-2">
            <div className="mx-auto h-12 w-12 rounded-full bg-primary/10 flex items-center justify-center text-primary">
              <Calendar className="h-6 w-6" />
            </div>
            <CardTitle className="text-xl">
              {events.length === 0 ? "No events created yet" : "No matching events found"}
            </CardTitle>
            <CardDescription className="max-w-md mx-auto">
              {events.length === 0
                ? "Get started by planning your first event with our step-by-step wizard. You can save drafts anytime."
                : "Try adjusting your search keywords or status filters."}
            </CardDescription>
          </CardHeader>
          {events.length === 0 && (
            <CardContent>
              <Button asChild size="lg">
                <Link href="/dashboard/events/new">
                  <Plus className="h-4 w-4 mr-2" />
                  Create Your First Event
                </Link>
              </Button>
            </CardContent>
          )}
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredEvents.map((ev) => (
            <Card key={ev.id} className="hover:border-primary/40 transition-all flex flex-col justify-between">
              <CardHeader className="pb-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1">
                    <span className="text-xs font-semibold text-primary">{ev.category.name}</span>
                    <CardTitle className="text-lg hover:text-primary transition-colors">
                      <Link href={`/dashboard/events/${ev.id}`}>
                        {ev.name}
                      </Link>
                    </CardTitle>
                  </div>
                  {getStatusBadge(ev.status)}
                </div>
              </CardHeader>

              <CardContent className="space-y-3 flex-1 text-sm text-muted-foreground">
                {ev.startsAt && (
                  <div className="flex items-center gap-2 text-xs">
                    <Clock className="h-3.5 w-3.5 text-foreground shrink-0" />
                    <span className="text-foreground font-medium">
                      {new Date(ev.startsAt).toLocaleDateString(undefined, {
                        weekday: "short",
                        year: "numeric",
                        month: "short",
                        day: "numeric",
                      })}
                    </span>
                  </div>
                )}

                <div className="flex items-center gap-2 text-xs">
                  {ev.mode === "ONLINE" ? (
                    <>
                      <Globe className="h-3.5 w-3.5 shrink-0" />
                      <span>Online Event</span>
                    </>
                  ) : (
                    <>
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      <span className="truncate">{ev.venueName || ev.address || "Location TBD"}</span>
                    </>
                  )}
                </div>

                {ev.description && (
                  <p className="text-xs line-clamp-2 text-muted-foreground/90">
                    {ev.description}
                  </p>
                )}
              </CardContent>

              <div className="px-6 py-3 border-t border-border flex items-center justify-between mt-auto">
                <EventActionButtons
                  eventId={ev.id}
                  eventName={ev.name}
                  status={ev.status}
                />

                <Button variant="ghost" size="sm" asChild className="text-xs">
                  <Link href={`/dashboard/events/${ev.id}`}>
                    Details
                    <ArrowRight className="h-3.5 w-3.5 ml-1" />
                  </Link>
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
