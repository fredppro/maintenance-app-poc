import { render, screen } from "@testing-library/react";
import { waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Button } from "./button";
import { ButtonGroup } from "./button-group";
import { Card } from "./card";
import {
  Combobox,
  ComboboxContent,
  ComboboxInput,
  ComboboxItem,
  ComboboxList,
} from "./combobox";
import { Command, CommandItem } from "./command";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "./dropdown-menu";
import { Input } from "./input";
import { InputGroup, InputGroupInput } from "./input-group";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "./select";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "./popover";
import { Tabs, TabsList, TabsTrigger } from "./tabs";
import { Textarea } from "./textarea";

describe("shared control geometry", () => {
  it("uses shared control tokens while keeping structural surfaces restrained", () => {
    render(
      <>
        <Input aria-label="Default input" />
        <Select><SelectTrigger aria-label="Default select"><SelectValue /></SelectTrigger></Select>
        <Button>Default button</Button>
        <InputGroup><InputGroupInput aria-label="Search input" /></InputGroup>
        <Textarea aria-label="Notes" />
        <Card data-testid="card">Content</Card>
      </>,
    );
    for (const control of [
      screen.getByRole("textbox", { name: "Default input" }),
      screen.getByRole("combobox", { name: "Default select" }),
      screen.getByRole("button", { name: "Default button" }),
    ]) {
      expect(control).toHaveClass("rounded-control");
    }
    expect(screen.getByRole("textbox", { name: "Default input" })).toHaveClass("h-control");
    expect(screen.getByRole("textbox", { name: "Search input" }).parentElement).toHaveClass("h-control", "rounded-control");
    expect(screen.getByRole("textbox", { name: "Notes" })).toHaveClass("rounded-control-sm", "min-h-20");
    expect(screen.getByTestId("card")).toHaveClass("rounded-xl");
    expect(screen.getByTestId("card")).not.toHaveClass("rounded-control");
  });

  it("exposes explicit compact variants without leaking custom attributes to the DOM", () => {
    render(
      <>
        <Input aria-label="Compact input" controlSize="sm" />
        <Button size="sm">Compact button</Button>
        <InputGroup controlSize="sm"><InputGroupInput aria-label="Compact search" controlSize="sm" /></InputGroup>
      </>,
    );
    expect(screen.getByRole("textbox", { name: "Compact input" })).toHaveAttribute("data-size", "sm");
    expect(screen.getByRole("textbox", { name: "Compact input" })).not.toHaveAttribute("controlSize");
    expect(screen.getByRole("button", { name: "Compact button" })).toHaveClass("h-control-sm", "rounded-control-sm");
    expect(screen.getByRole("textbox", { name: "Compact search" }).parentElement).toHaveAttribute("data-size", "sm");
  });

  it("keeps rounded ends on grouped controls and concentric tab radii", () => {
    render(
      <>
        <ButtonGroup aria-label="Navigation"><Button variant="outline">Previous</Button><Button variant="outline">Today</Button><Button variant="outline">Next</Button></ButtonGroup>
        <Tabs defaultValue="details"><TabsList><TabsTrigger value="details">Details</TabsTrigger><TabsTrigger value="execution">Execution</TabsTrigger></TabsList></Tabs>
      </>,
    );
    const group = screen.getByRole("group", { name: "Navigation" });
    expect(group).toHaveClass(
      "rounded-control",
      "[&>*:hover]:relative",
      "[&>*:hover]:z-10",
      "[&>*:not(:first-child)]:-ml-px",
    );
    expect(group).not.toHaveClass("[&>*:not(:first-child)]:border-l-0");
    expect(screen.getByRole("button", { name: "Today" })).toHaveClass(
      "hover:border-ring/50",
    );
    expect(screen.getByRole("tablist")).toHaveClass("rounded-control", "p-1", "h-control");
    expect(screen.getByRole("tab", { name: "Details" })).toHaveClass("rounded-control-inner");
  });

  it("uses card-radius popup surfaces and consistent rounded option rows", async () => {
    render(
      <>
        <Popover open>
          <PopoverTrigger asChild>
            <Button>Open popover</Button>
          </PopoverTrigger>
          <PopoverContent>Popover option surface</PopoverContent>
        </Popover>
        <Select open value="alpha" onValueChange={() => {}}>
          <SelectTrigger aria-label="Select option">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              <SelectItem value="alpha">Alpha</SelectItem>
            </SelectGroup>
          </SelectContent>
        </Select>
        <DropdownMenu open>
          <DropdownMenuTrigger asChild>
            <Button>Open menu</Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem>Menu option</DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
        <Command>
          <CommandItem>Command option</CommandItem>
        </Command>
        <Combobox open items={["North site"]}>
          <ComboboxInput aria-label="Find a site" />
          <ComboboxContent>
            <ComboboxList>
              {(item) => (
                <ComboboxItem key={item} value={item}>
                  {item}
                </ComboboxItem>
              )}
            </ComboboxList>
          </ComboboxContent>
        </Combobox>
      </>,
    );

    await waitFor(() => {
      expect(document.querySelector('[data-slot="combobox-content"]')).toHaveClass(
        "rounded-xl",
      );
    });

    for (const selector of [
      '[data-slot="popover-content"]',
      '[data-slot="select-content"]',
      '[data-slot="dropdown-menu-content"]',
      '[data-slot="command"]',
    ]) {
      expect(document.querySelector(selector)).toHaveClass("rounded-xl");
    }

    for (const selector of [
      '[data-slot="select-item"]',
      '[data-slot="dropdown-menu-item"]',
      '[data-slot="command-item"]',
      '[data-slot="combobox-item"]',
    ]) {
      expect(document.querySelector(selector)).toHaveClass("rounded-md");
    }
  });
});
