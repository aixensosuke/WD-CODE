(() => {
    "use strict";

    const members = [
        { name: "Sample Member A", position: "President", club: "Coding Club" },
        { name: "Sample Member B", position: "Secretary", club: "Design Club" }
    ];
    const stories = [
        { title: "Sample hackathon", club: "Coding Club", content: "An example of a club project." },
        { title: "Sample exhibition", club: "Design Club", content: "An example of a design event." }
    ];
    const message = document.getElementById("success-message");
    const sections = {
        committee: {
            items: members,
            list: document.getElementById("committee-list"),
            fields: ["name", "position", "club"],
            empty: "No committee members added yet.",
            label: "member"
        },
        story: {
            items: stories,
            list: document.getElementById("success-stories"),
            fields: ["title", "club", "content"],
            empty: "No success stories yet.",
            label: "story"
        }
    };

    // Entries and the most recently removed entry exist only in tab memory.
    let lastDeletion = null;

    function announce(text) {
        message.textContent = text;
        message.hidden = false;
    }

    function element(tag, text, className) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
    }

    function action(label, entryLabel, handler) {
        const button = element("button", label);
        button.type = "button";
        button.setAttribute("aria-label", label + " " + entryLabel);
        button.addEventListener("click", handler);
        return button;
    }

    function render(focus = null) {
        let nextFocus;
        for (const [type, section] of Object.entries(sections)) {
            section.list.replaceChildren();
            document.getElementById(type + "-undo").hidden = lastDeletion?.type !== type;
            if (!section.items.length) {
                section.list.append(element("p", section.empty, "empty-state"));
            }
            section.items.forEach((entry, index) => {
                const card = element("article", undefined,
                    type === "committee" ? "committee-member" : "success-story");
                const details = element("div");
                if (type === "committee") {
                    details.append(element("h3", entry.name),
                        element("p", entry.position + " - " + entry.club));
                } else {
                    details.append(element("h3", entry.title),
                        element("h4", entry.club), element("p", entry.content));
                }
                const controls = element("div", undefined, "action-buttons");
                const entryLabel = section.label + " " + (type === "committee" ? entry.name : entry.title);
                const editButton = action("Edit", entryLabel, () => edit(type, index));
                controls.append(
                    editButton,
                    action("Delete", entryLabel, () => {
                        const [entry] = section.items.splice(index, 1);
                        // Only the latest deletion is undoable, across both lists.
                        lastDeletion = { type, index, entry };
                        render({ type, index: Math.min(index, section.items.length - 1) });
                        announce("Removed sample " + section.label + ". Undo is available in this section.");
                    })
                );
                if (focus && focus.type === type && focus.index === index) {
                    nextFocus = editButton;
                }
                card.append(details, controls);
                section.list.append(card);
            });
        }
        document.getElementById("club-count").textContent =
            new Set([...members, ...stories].map(entry => entry.club)).size;
        document.getElementById("member-count").textContent = members.length;
        document.getElementById("story-count").textContent = stories.length;
        // Rebuilding the list replaces its controls. Restore focus to the revised
        // or nearest surviving entry, or Add when the list is now empty.
        if (focus) {
            (nextFocus || document.getElementById(focus.type + "-add")).focus();
        }
    }

    function edit(type, index = null) {
        const section = sections[type];
        const dialog = document.getElementById(type + "-modal");
        const form = dialog.querySelector("form");
        form.reset();
        for (const field of section.fields) {
            form.elements.namedItem(field).setCustomValidity("");
        }
        form.dataset.index = index === null ? "" : String(index);
        document.getElementById(type + "-title").textContent =
            (index === null ? "Add " : "Edit ") + section.label;
        if (index !== null) {
            for (const field of section.fields) {
                form.elements.namedItem(field).value = section.items[index][field];
            }
        }
        dialog.showModal();
    }

    for (const [type, section] of Object.entries(sections)) {
        const dialog = document.getElementById(type + "-modal");
        const form = dialog.querySelector("form");

        document.getElementById(type + "-add").addEventListener("click", () => edit(type));
        document.getElementById(type + "-undo").addEventListener("click", () => {
            if (lastDeletion?.type !== type) return;
            const { index, entry } = lastDeletion;
            lastDeletion = null;
            section.items.splice(index, 0, entry);
            render({ type, index });
            announce("Restored sample " + section.label + ".");
        });
        dialog.querySelector(".close").addEventListener("click", () => dialog.close());
        for (const field of section.fields) {
            form.elements.namedItem(field).addEventListener("input", event => {
                event.target.setCustomValidity("");
            });
        }
        form.addEventListener("submit", event => {
            event.preventDefault();
            const entry = {};
            for (const field of section.fields) {
                const input = form.elements.namedItem(field);
                entry[field] = input.value.trim();
                if (!entry[field]) {
                    input.setCustomValidity("Enter a non-blank sample value.");
                    input.reportValidity();
                    return;
                }
            }
            const index = form.dataset.index;
            if (index === "") section.items.push(entry);
            else section.items[Number(index)] = entry;
            dialog.close();
            render({ type, index: index === "" ? -1 : Number(index) });
            announce((index === "" ? "Added" : "Updated") + " sample " + section.label + ".");
        });
    }

    document.getElementById("email-preview").addEventListener("click", () => {
        announce("Preview only. No email was sent; this demo has no email service.");
    });

    render();
})();
