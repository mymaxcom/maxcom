package my.maxcom.app.live

/* The names of a live's recordings, kept by the box's session id until the app has filed them (audit 2 H4). A live
   that ends without the app's Berhenti flow (the notification, the unattended rule, the lost camera, a dead process)
   used to lose its names at the next start: the files stayed in Movies/MAXCOM but were never offered for upload,
   joined or cleaned. Pure: the store is a small key-value interface, so the rules are unit tested on the JVM. */

class RecordingClaims(private val store: Store, private val clock: () -> Long = System::currentTimeMillis) {
    /** Strings by key (the engine's private preferences; a map in the tests). A null value removes the key. */
    interface Store {
        fun get(key: String): String?
        fun put(key: String, value: String?)
    }

    companion object {
        /** Lives kept unclaimed at most; the oldest goes first. */
        const val MAX_KEPT = 20
        private const val ID = "claims.id"
        private const val NAMES = "claims.names"
        private const val CLAIMED = "claims.claimed"
        private const val KEPT = "claims.kept"
        // Session ids are letters, digits, dash and underscore; file names hold no comma, semicolon or equals sign.
        private const val NAME_SEP = ","
        private const val ENTRY_SEP = ";"
        private const val ID_SEP = "="
    }

    /** The live now (or the last one) belongs to [id]; a blank id says nothing. */
    fun sessionId(id: String) {
        val clean = LiveSessionHolder.cleanId(id)
        if (clean.isEmpty() || clean == store.get(ID)) return
        store.put(ID, clean)
        store.put(CLAIMED, null)
    }

    /** The names the live now (or the last one) wrote so far. */
    fun names(list: List<String>) {
        // A live the box gave no session id keeps its names under a local id (its start time), so they are still offered.
        if (list.isNotEmpty() && store.get(ID).isNullOrEmpty()) {
            store.put(ID, "local-${clock()}")
            store.put(CLAIMED, null)
        }
        store.put(NAMES, list.joinToString(NAME_SEP))
    }

    fun recorded(id: String, list: List<String>) {
        sessionId(id)
        names(list)
    }

    /** A new live starts: the last one's names, when nobody claimed them, are kept under its session id. */
    fun newLive() {
        val id = store.get(ID).orEmpty()
        val list = split(store.get(NAMES))
        if (id.isNotEmpty() && list.isNotEmpty() && store.get(CLAIMED) == null) {
            val kept = kept()
            kept.remove(id)
            kept[id] = list
            while (kept.size > MAX_KEPT) kept.remove(kept.keys.first())
            saveKept(kept)
        }
        store.put(ID, null)
        store.put(NAMES, null)
        store.put(CLAIMED, null)
    }

    /** Every live whose names were not claimed yet; the running one ([live]) is not offered, it files itself. */
    fun pending(live: Boolean): Map<String, List<String>> {
        val out = kept()
        val id = store.get(ID).orEmpty()
        val list = split(store.get(NAMES))
        if (!live && id.isNotEmpty() && list.isNotEmpty() && store.get(CLAIMED) == null) out[id] = list
        return out
    }

    /** The app has filed the names of [id]. */
    fun claim(id: String) {
        val clean = LiveSessionHolder.cleanId(id)
        if (clean.isEmpty()) return
        val kept = kept()
        if (kept.remove(clean) != null) saveKept(kept)
        if (store.get(ID) == clean) store.put(CLAIMED, "1")
    }

    private fun split(raw: String?) = (raw ?: "").split(NAME_SEP).filter { it.isNotEmpty() }

    private fun kept(): LinkedHashMap<String, List<String>> {
        val out = LinkedHashMap<String, List<String>>()
        for (entry in (store.get(KEPT) ?: "").split(ENTRY_SEP)) {
            val id = entry.substringBefore(ID_SEP, "")
            val list = split(entry.substringAfter(ID_SEP, ""))
            if (id.isNotEmpty() && list.isNotEmpty()) out[id] = list
        }
        return out
    }

    private fun saveKept(kept: Map<String, List<String>>) {
        store.put(KEPT, if (kept.isEmpty()) null else kept.entries.joinToString(ENTRY_SEP) { "${it.key}$ID_SEP${it.value.joinToString(NAME_SEP)}" })
    }
}
