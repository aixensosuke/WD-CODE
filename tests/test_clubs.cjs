const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const root = process.env.WD_ROOT || path.resolve(__dirname, "..");
const html = readFileSync(path.join(root, "clubs.html"), "utf8");

// Lightweight test doubles exercise the actual page script without a browser
// dependency. Native layout/dialog focus still require manual browser testing.
class Element {
    constructor(tag) {
        this.tag = tag;
        this.children = [];
        this.events = {};
        this.dataset = {};
        this.attributes = {};
        this.value = "";
        this.hidden = true;
        this.textContent = "";
    }
    addEventListener(name, handler) { (this.events[name] ||= []).push(handler); }
    emit(name) {
        const event = { target: this, prevented: false, preventDefault() { this.prevented = true; } };
        for (const handler of this.events[name] || []) handler(event);
        return event;
    }
    append(...children) { this.children.push(...children); }
    replaceChildren() { this.children = []; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    focus() { this.focused = true; }
    setAttribute(name, value) { this.attributes[name] = value; }
    getAttribute(name) { return this.attributes[name] ?? null; }
    setCustomValidity(value) { this.validity = value; }
    reportValidity() { this.reported = true; }
    set innerHTML(_) { throw Error("Unexpected markup parsing"); }
}

function boot() {
    assert.match(html, /<script src="clubs\.js" defer><\/script>/);
    assert.doesNotMatch(html, /<script[^>]+src="https?:/);
    const nodes = new Map();
    for (const match of html.matchAll(/<([a-z]+)[^>]*\sid="([^"]+)"[^>]*>/g)) {
        nodes.set(match[2], new Element(match[1]));
    }
    const get = id => {
        assert.ok(nodes.has(id), "Missing real page element: " + id);
        return nodes.get(id);
    };
    const ids = {
        committee: ["name", "position", "club"],
        story: ["title", "club", "content"]
    };
    for (const [type, fields] of Object.entries(ids)) {
        const dialog = get(type + "-modal");
        const form = get(type + "-form");
        assert.equal(dialog.tag, "dialog");
        const labelField = field => type === "committee" ? "member-" + field : field === "title" ? "story-name" : "story-" + field;
        const inputs = Object.fromEntries(fields.map(field => [field, get(labelField(field))]));
        const close = new Element("button");
        dialog.querySelector = selector => selector === "form" ? form : close;
        form.elements = { namedItem: name => inputs[name] };
        form.reset = () => { for (const input of Object.values(inputs)) input.value = ""; };
        dialog.testClose = close;
    }
    const document = { getElementById: get, createElement: tag => new Element(tag) };
    vm.runInNewContext(readFileSync(path.join(root, "clubs.js"), "utf8"), { document });
    return { get };
}

function submit(get, type, values) {
    const form = get(type + "-form");
    for (const [name, value] of Object.entries(values)) form.elements.namedItem(name).value = value;
    assert.equal(form.emit("submit").prevented, true, "Never submit records to a service");
}

function cardButton(card, label) {
    const controls = card.children[1];
    return controls.children.find(button => button.textContent === label);
}

test("the page loads fictional sample records without third-party scripts", () => {
    const { get } = boot();
    assert.equal(get("committee-list").children.length, 2);
    assert.equal(get("success-stories").children.length, 2);
    assert.equal(get("club-count").textContent, 2);
    assert.equal(get("member-count").textContent, 2);
    assert.equal(get("story-count").textContent, 2);
});

test("member add, edit and delete keep counts and literal text synchronized", () => {
    const { get } = boot();
    get("committee-add").emit("click");
    assert.equal(get("committee-modal").open, true);
    submit(get, "committee", { name: "Sample <b>name</b>", position: "  ", club: "Test Club" });
    assert.equal(get("committee-modal").open, true);
    assert.equal(get("committee-form").elements.namedItem("position").reported, true);
    assert.equal(get("member-count").textContent, 2);
    get("committee-form").elements.namedItem("position").emit("input");
    submit(get, "committee", { position: "  Lead " });
    assert.equal(get("committee-modal").open, false);
    assert.equal(get("member-count").textContent, 3);
    assert.equal(get("club-count").textContent, 3);
    let card = get("committee-list").children[2];
    assert.equal(card.children[0].children[0].textContent, "Sample <b>name</b>");
    cardButton(card, "Edit").emit("click");
    assert.equal(get("committee-form").elements.namedItem("position").value, "Lead");
    submit(get, "committee", { position: "Coordinator" });
    card = get("committee-list").children[2];
    assert.equal(card.children[0].children[1].textContent, "Coordinator - Test Club");
    cardButton(card, "Delete").emit("click");
    assert.equal(get("member-count").textContent, 2);
    assert.equal(get("club-count").textContent, 2);
});

test("story edit/delete, dialog close, and email preview are local only", () => {
    const { get } = boot();
    get("story-add").emit("click");
    get("story-modal").testClose.emit("click");
    assert.equal(get("story-modal").open, false);
    get("story-add").emit("click");
    submit(get, "story", { title: "Sample <b>draft</b>", club: "Test Club", content: "Demo only" });
    assert.equal(get("story-count").textContent, 3);
    let card = get("success-stories").children[2];
    assert.equal(card.children[0].children[0].textContent, "Sample <b>draft</b>");
    cardButton(card, "Edit").emit("click");
    assert.equal(get("story-form").elements.namedItem("content").value, "Demo only");
    submit(get, "story", { content: "Revised demo" });
    card = get("success-stories").children[2];
    assert.equal(card.children[0].children[2].textContent, "Revised demo");
    get("email-preview").emit("click");
    assert.match(get("success-message").textContent, /No email was sent/);
    cardButton(card, "Delete").emit("click");
    assert.equal(get("story-count").textContent, 2);
    // A completely fresh page instance restores the sample data.
    assert.equal(boot().get("story-count").textContent, 2);
});

test("repeated action buttons identify the specific sample entry", () => {
    const { get } = boot();
    const member = get("committee-list").children[0];
    const story = get("success-stories").children[0];
    assert.equal(cardButton(member, "Edit").getAttribute("aria-label"), "Edit member Sample Member A");
    assert.equal(cardButton(member, "Delete").getAttribute("aria-label"), "Delete member Sample Member A");
    assert.equal(cardButton(story, "Edit").getAttribute("aria-label"), "Edit story Sample hackathon");
    assert.equal(cardButton(story, "Delete").getAttribute("aria-label"), "Delete story Sample hackathon");
});

test("save edits and delete records return keyboard focus to relevant surviving controls", () => {
    const { get } = boot();
    let card = get("committee-list").children[0];
    cardButton(card, "Edit").emit("click");
    submit(get, "committee", { name: "Renamed sample" });
    card = get("committee-list").children[0];
    assert.equal(cardButton(card, "Edit").focused, true);
    assert.equal(cardButton(card, "Edit").getAttribute("aria-label"), "Edit member Renamed sample");
    cardButton(card, "Delete").emit("click");
    card = get("committee-list").children[0];
    assert.equal(cardButton(card, "Edit").focused, true);
    assert.equal(get("committee-add").focused, undefined);
    cardButton(card, "Delete").emit("click");
    assert.equal(get("committee-add").focused, true);
    assert.equal(get("member-count").textContent, 0);
});

test("undo restores the last deleted member or story only once", () => {
    const { get } = boot();
    // Hidden non-submit buttons must also be correct before JS loads.
    assert.match(html, /<button id="committee-undo" type="button" hidden>/);
    assert.match(html, /<button id="story-undo" type="button" hidden>/);
    assert.equal(get("committee-undo").hidden, true);
    assert.equal(get("story-undo").hidden, true);
    const member = get("committee-list").children[0];
    cardButton(member, "Delete").emit("click");
    assert.equal(get("member-count").textContent, 1);
    assert.equal(get("committee-undo").hidden, false);
    get("committee-undo").emit("click");
    assert.equal(get("member-count").textContent, 2);
    let restored = get("committee-list").children[0];
    assert.equal(restored.children[0].children[0].textContent, "Sample Member A");
    assert.equal(cardButton(restored, "Edit").focused, true);
    assert.equal(get("committee-undo").hidden, true);
    get("committee-undo").emit("click");
    assert.equal(get("member-count").textContent, 2);

    // The most recent deletion supersedes older undo history across sections.
    cardButton(restored, "Delete").emit("click");
    const story = get("success-stories").children[0];
    cardButton(story, "Delete").emit("click");
    assert.equal(get("committee-undo").hidden, true);
    assert.equal(get("story-undo").hidden, false);
    assert.equal(get("club-count").textContent, 1);
    get("committee-undo").emit("click");
    assert.equal(get("member-count").textContent, 1);
    assert.equal(get("story-count").textContent, 1);
    get("story-undo").emit("click");
    assert.equal(get("story-count").textContent, 2);
    assert.equal(get("club-count").textContent, 2);
    restored = get("success-stories").children[0];
    assert.equal(restored.children[0].children[0].textContent, "Sample hackathon");
    assert.equal(cardButton(restored, "Edit").focused, true);
    assert.equal(get("story-undo").hidden, true);
    assert.match(get("success-message").textContent, /Restored sample story/);
    // Undo state is intentionally never stored across reloads.
    assert.equal(boot().get("story-undo").hidden, true);
});


test("undo of the last remaining entry preserves later additions and restores all fields", () => {
    const { get } = boot();
    cardButton(get("committee-list").children[1], "Delete").emit("click");
    cardButton(get("committee-list").children[0], "Delete").emit("click");
    assert.equal(get("member-count").textContent, 0);
    assert.equal(get("committee-add").focused, true);
    get("committee-add").emit("click");
    submit(get, "committee", { name: "New sample", position: "Coordinator", club: "New Club" });
    get("committee-undo").emit("click");
    const cards = get("committee-list").children;
    assert.equal(get("member-count").textContent, 2);
    assert.equal(get("club-count").textContent, 3);
    assert.equal(cards[0].children[0].children[0].textContent, "Sample Member A");
    assert.equal(cards[0].children[0].children[1].textContent, "President - Coding Club");
    assert.equal(cards[1].children[0].children[0].textContent, "New sample");
    assert.equal(get("committee-undo").hidden, true);
});
