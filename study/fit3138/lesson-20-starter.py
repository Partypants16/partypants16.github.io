"""Lesson 20 starter: use the ERP as a service, through its API.

Task: with Odoo's External API (XML-RPC), (a) read the on-hand quantity of every bike, and (b) create and
confirm a sales order for 1 bike for a new customer called "Web customer".

What you need: Python 3 (standard library only: xmlrpc.client, nothing to install). For the live run, your
own Odoo 18 on http://localhost:8069 with the lessons' database, and an API key (in Odoo: your user's
Preferences > Account Security > New API Key; developer mode must be on).

How to run:
    python lesson-20-starter.py          checks your three functions against a small practice server
                                         built into this file (no Odoo needed). Every check should say PASS.
    python lesson-20-starter.py --live   runs your functions against your real Odoo (fill in the settings
                                         below first) and prints what they return. Then do the lesson's
                                         Check in Odoo itself.
The practice server answers these calls the way Odoo 18 does, but it is a stand-in: the live run
against your own Odoo is the real test.

Steps: fill in the three functions marked TODO (steps 1 to 3), in order. Every call you need is on the
External API page of the Odoo 18.0 documentation: connecting and logging in, search_read, create, and
calling a model's own method with execute_kw. Open the bottom half of this file (the practice server and
the checks) only after you've tried the task: it shows the expected answers for the practice data.

Credit: written for this lesson against the Odoo 18.0 documentation, "External API", (c) Odoo S.A.,
CC BY-SA 4.0 (https://www.odoo.com/documentation/18.0/developer/reference/external_api.html). No code is
copied from it.
"""

import sys
import xmlrpc.client

# ----------------------------------------------------------------------------- your settings (live run only)

URL = "http://localhost:8069"
DB = "southbank"
USER = "admin"                         # your Odoo login (often an email address)
API_KEY = "paste-your-api-key-here"    # never commit or share a real key
BIKE_CATEGORY = "Bikes / Finished"     # the product category your bikes are in (Lesson 4)
ORDER_PRODUCT = "Touring Bike"         # the bike the live run orders
WEB_CUSTOMER = "Web customer"


# ----------------------------------------------------------------------------- your code

def connect(url, db, user, key):
    """Log in. Return (uid, models): uid is your user id (an int), models is the proxy for the
    /xmlrpc/2/object endpoint. Raise RuntimeError if the login fails."""
    # TODO (step 1a): make an xmlrpc.client.ServerProxy for the /xmlrpc/2/common endpoint of url, and log in
    #                 with its authenticate() call (database, login, API key, and an empty dict).
    # TODO (step 1b): authenticate() returns False when the login fails: raise RuntimeError then, with a
    #                 message that says what to check.
    # TODO (step 1c): make a ServerProxy for the /xmlrpc/2/object endpoint and return (uid, that proxy).
    raise NotImplementedError("step 1: connect()")


def read_bike_stock(models, db, uid, key, category=BIKE_CATEGORY):
    """Return {product name: quantity on hand} for every product in `category` (its full name, such as
    "Bikes / Finished"), including any with nothing on hand."""
    # TODO (step 2a): with models.execute_kw(...), call search_read on the model 'product.product', with a
    #                 domain that keeps only the products whose category ('categ_id') is `category`.
    #                 Filter on the category, not on the product's name.
    # TODO (step 2b): ask only for the fields you need: the name and the quantity on hand ('qty_available').
    # TODO (step 2c): turn the list of records into a dict {name: quantity}.
    raise NotImplementedError("step 2: read_bike_stock()")


def create_web_order(models, db, uid, key, product_name, qty=1, customer=WEB_CUSTOMER):
    """Create and confirm a sales order for `qty` of the product called `product_name`, for the customer
    called `customer`. Return (order id, order name), e.g. (12, "S00012").
    Reuse the customer if a contact with exactly that name exists, otherwise create it. If no product has
    exactly that name, raise ValueError and create nothing."""
    # TODO (step 3a): find the product's id by its exact name in 'product.product'; none found: ValueError.
    # TODO (step 3b): find the customer by its exact name in 'res.partner'; if there is none, create it
    #                 (create returns the new record's id).
    # TODO (step 3c): create a 'sale.order' for that customer with one order line. Lines are written inside
    #                 the order, in its 'order_line' field, as [0, 0, {...the line's fields...}]; a line needs
    #                 'product_id' and 'product_uom_qty'.
    # TODO (step 3d): confirm the order: call the model's method 'action_confirm' on it through execute_kw.
    # TODO (step 3e): read the order's 'name' and return (order id, name).
    raise NotImplementedError("step 3: create_web_order()")


# ----------------------------------------------------------------------------- live run

def live():
    uid, models = connect(URL, DB, USER, API_KEY)
    print(f"Logged in to {DB} as user {uid}.")
    stock = read_bike_stock(models, DB, uid, API_KEY)
    print(f"On hand in '{BIKE_CATEGORY}':")
    for name, q in sorted(stock.items()):
        print(f"  {name}: {q:g}")
    so_id, so_name = create_web_order(models, DB, uid, API_KEY, ORDER_PRODUCT)
    print(f"Created and confirmed {so_name} (id {so_id}) for {WEB_CUSTOMER}: 1 x {ORDER_PRODUCT}.")
    print("Now the lesson's Check in Odoo: the order is in Sales, reserves stock, and shows in your pivot.")


# ============================================================================= open after you've tried it
# The practice server: a tiny stand-in for Odoo's two XML-RPC endpoints, with made-up data, so the checks
# run with no Odoo. It answers the calls the way Odoo 18 does for these models (search, search_read, read,
# create, write, name_search, search_count, and sale.order's action_confirm), but knows nothing else.

import threading                                                             # noqa: E402
from xmlrpc.server import (MultiPathXMLRPCServer, SimpleXMLRPCDispatcher,    # noqa: E402
                           SimpleXMLRPCRequestHandler)

_FIELDS = {
    "product.category": {"name": "char", "complete_name": "char", "display_name": "char",
                         "parent_id": "product.category"},
    "stock.location": {"name": "char", "complete_name": "char", "display_name": "char", "usage": "char"},
    "product.product": {"name": "char", "display_name": "char", "default_code": "char", "type": "char",
                        "is_storable": "bool", "categ_id": "product.category", "list_price": "float",
                        "qty_available": "float", "free_qty": "float", "virtual_available": "float",
                        "active": "bool"},
    "stock.quant": {"product_id": "product.product", "location_id": "stock.location", "quantity": "float",
                    "reserved_quantity": "float", "display_name": "char"},
    "res.partner": {"name": "char", "display_name": "char", "email": "char", "phone": "char", "street": "char",
                    "city": "char", "comment": "char", "is_company": "bool", "customer_rank": "int"},
    "sale.order": {"name": "char", "display_name": "char", "partner_id": "res.partner", "state": "char",
                   "order_line": "o2m:sale.order.line", "amount_total": "float", "client_order_ref": "char",
                   "origin": "char", "note": "char"},
    "sale.order.line": {"order_id": "sale.order", "product_id": "product.product", "product_uom_qty": "float",
                        "price_unit": "float", "discount": "float", "name": "char", "display_name": "char"},
}
_FIELDS["product.template"] = _FIELDS["product.product"]


class PracticeOdoo:
    """The made-up company behind the practice server (my own numbers)."""

    DB, LOGIN, KEY, UID = "practice", "learner", "practice-key", 2

    def __init__(self):
        cats = [(1, "All", False), (2, "Bikes", False), (3, "Components", 2), (4, "Finished", 2),
                (5, "Valuation tests", False)]
        locs = [(1, "SBK/Stock", "internal"), (2, "SBK/Stock/Finished", "internal"), (3, "SBK/Output", "internal"),
                (4, "Partners/Customers", "customer"), (5, "Partners/Vendors", "supplier")]
        prods = [(1, "Frame", 3, 120), (2, "Wheel", 3, 45), (3, "Drivetrain kit", 3, 95), (4, "Handlebar kit", 3, 30),
                 (5, "Bike pump", 3, 35), (6, "Touring Bike", 4, 900), (7, "Touring Bike – custom colour", 4, 1050),
                 (8, "City Bike", 4, 640), (9, "FIFO test item", 5, 10)]
        quants = [(6, 2, 4), (6, 3, 2), (6, 4, 3), (8, 1, 3), (1, 1, 7), (2, 1, 18), (3, 1, 5), (4, 1, 9),
                  (5, 1, 5), (9, 1, 12)]          # (product, location, quantity): customers' stock isn't on hand
        partners = [(1, "Southbank Bikes Pty Ltd", True), (3, "Bike Shop Melbourne", True),
                    (4, "Wheels Pty Ltd", True), (5, "Spoke & Chain Traders", True)]
        self.data = {m: {} for m in _FIELDS if m != "product.template"}
        self.next_id = {m: 100 for m in self.data}
        self.next_so = 21
        for i, name, parent in cats:
            self.data["product.category"][i] = {"name": name, "parent_id": parent}
        for i, name, usage in locs:
            self.data["stock.location"][i] = {"name": name.split("/")[-1], "complete_name": name, "usage": usage}
        for i, name, categ, price in prods:
            self.data["product.product"][i] = {"name": name, "default_code": False, "type": "consu",
                                               "is_storable": True, "categ_id": categ, "list_price": float(price),
                                               "active": True}
        for k, (p, loc, q) in enumerate(quants, start=1):
            self.data["stock.quant"][k] = {"product_id": p, "location_id": loc, "quantity": float(q),
                                           "reserved_quantity": 0.0}
        for i, name, comp in partners:
            self.data["res.partner"][i] = {"name": name, "email": False, "is_company": comp, "customer_rank": 1}

    # --- the /xmlrpc/2/common endpoint
    def version(self):
        return {"server_version": "18.0", "server_version_info": [18, 0, 0, "final", 0, ""],
                "server_serie": "18.0", "protocol_version": 1}

    def authenticate(self, db, login, key, user_agent_env):
        return self.UID if (db, login, key) == (self.DB, self.LOGIN, self.KEY) else False

    # --- helpers
    def _table(self, model):
        if model == "product.template":
            model = "product.product"
        if model not in self.data:
            raise xmlrpc.client.Fault(1, f"Object {model} doesn't exist (the practice server only knows "
                                         f"{', '.join(sorted(_FIELDS))})")
        return model, self.data[model]

    def _value(self, model, rid, field):
        model, table = self._table(model)
        rec = table[rid]
        if field == "id":
            return rid
        if field not in _FIELDS[model]:
            raise xmlrpc.client.Fault(1, f"ValueError: Invalid field '{field}' on model '{model}'")
        if model == "product.category" and field in ("complete_name", "display_name"):
            parent = rec["parent_id"]
            return (self._value(model, parent, "complete_name") + " / " if parent else "") + rec["name"]
        if model == "stock.location" and field == "display_name":
            return rec["complete_name"]
        if model == "product.product" and field in ("qty_available", "free_qty", "virtual_available"):
            qs = [q for q in self.data["stock.quant"].values() if q["product_id"] == rid
                  and self.data["stock.location"][q["location_id"]]["usage"] == "internal"]
            on_hand = float(sum(q["quantity"] for q in qs))
            return on_hand if field == "qty_available" else on_hand - sum(q["reserved_quantity"] for q in qs)
        if field == "display_name":
            if model == "stock.quant":
                return self._value("product.product", rec["product_id"], "name")
            if model == "sale.order.line":
                return self._value("product.product", rec["product_id"], "name")
            return rec.get("name", "")
        if model == "sale.order" and field == "order_line":
            return sorted(i for i, ln in self.data["sale.order.line"].items() if ln["order_id"] == rid)
        if model == "sale.order" and field == "amount_total":
            return sum(ln["product_uom_qty"] * ln["price_unit"] for ln in self.data["sale.order.line"].values()
                       if ln["order_id"] == rid)
        return rec.get(field, False)

    def _out(self, model, rid, field):
        """A field as Odoo sends it: a many2one as [id, display name] (or False)."""
        model, _ = self._table(model)
        v = self._value(model, rid, field)
        kind = _FIELDS[model].get(field, "")
        if "." in kind and not kind.startswith("o2m") and v:
            return [v, self._value(kind, v, "display_name")]
        return v

    def _path(self, model, rid, path):
        """Follow 'categ_id.complete_name'-style paths; returns (value, field kind)."""
        model, _ = self._table(model)
        first, _, rest = path.partition(".")
        kind = _FIELDS[model].get(first, "int" if first == "id" else None)
        if kind is None:
            raise xmlrpc.client.Fault(1, f"ValueError: Invalid field '{first}' in domain on model '{model}'")
        v = self._value(model, rid, first)
        if rest:
            if "." not in kind or kind.startswith("o2m"):
                raise xmlrpc.client.Fault(1, f"ValueError: '{first}' on '{model}' isn't a relational field")
            return (self._path(kind, v, rest) if v else (False, "char"))
        return v, kind

    def _leaf(self, model, rid, leaf):
        if not isinstance(leaf, (list, tuple)) or len(leaf) != 3:
            raise xmlrpc.client.Fault(1, f"ValueError: Invalid leaf {leaf!r} (a condition is [field, operator, value])")
        field, op, val = leaf
        v, kind = self._path(model, rid, field)
        if "." in kind and not kind.startswith("o2m"):                  # a many2one: by id, or by name
            if op == "child_of":
                ids = [val] if isinstance(val, int) else [i for i in self.data[kind]
                                                          if self._value(kind, i, "display_name") == val]
                while v:
                    if v in ids:
                        return True
                    v = self.data[kind][v].get("parent_id")
                return False
            if isinstance(val, str) or (isinstance(val, list) and val and isinstance(val[0], str)):
                v = self._value(kind, v, "display_name") if v else ""
        s, t = (str(v).lower(), str(val).lower())
        ops = {"=": lambda: v == val, "!=": lambda: v != val, "<": lambda: v < val, ">": lambda: v > val,
               "<=": lambda: v <= val, ">=": lambda: v >= val, "in": lambda: v in val,
               "not in": lambda: v not in val, "like": lambda: str(val) in str(v), "ilike": lambda: t in s,
               "not ilike": lambda: t not in s, "=like": lambda: v == val, "=ilike": lambda: s == t}
        if op not in ops:
            raise xmlrpc.client.Fault(1, f"ValueError: the practice server doesn't know the operator {op!r}")
        return ops[op]()

    def _match(self, model, rid, domain):
        stack = []
        for item in reversed(list(domain)):
            if item == "!":
                stack.append(not stack.pop())
            elif item in ("&", "|"):
                a, b = stack.pop(), stack.pop()
                stack.append((a and b) if item == "&" else (a or b))
            else:
                stack.append(self._leaf(model, rid, item))
        return all(stack)

    def _search(self, model, domain=(), offset=0, limit=None, order=None):
        model, table = self._table(model)
        ids = [i for i in sorted(table) if self._match(model, i, domain or [])]
        if order:
            key, _, direction = str(order).split(",")[0].strip().partition(" ")
            ids.sort(key=lambda i: (self._value(model, i, key) if key != "id" else i),
                     reverse=direction.strip().lower() == "desc")
        ids = ids[offset or 0:]
        return ids[:limit] if limit else ids

    def _read(self, model, ids, fields=None):
        model, table = self._table(model)
        ids = [ids] if isinstance(ids, int) else list(ids)
        fields = list(fields or ["id"] + list(_FIELDS[model]))
        out = []
        for i in ids:
            if i not in table:
                raise xmlrpc.client.Fault(1, f"MissingError: record {model}({i}) doesn't exist")
            out.append({"id": i, **{f: self._out(model, i, f) for f in fields if f != "id"}})
        return out

    def _create(self, model, vals):
        model, table = self._table(model)
        if isinstance(vals, list):
            return [self._create(model, v) for v in vals]
        if not isinstance(vals, dict):
            raise xmlrpc.client.Fault(1, f"ValueError: create() takes a dict of field values, not {vals!r}")
        for f in vals:
            if f not in _FIELDS[model] or f in ("display_name", "state", "amount_total", "complete_name"):
                raise xmlrpc.client.Fault(1, f"ValueError: Invalid field '{f}' in '{model}'")
        rid = self.next_id[model]
        if model == "res.partner":
            if not vals.get("name"):
                raise xmlrpc.client.Fault(1, "ValidationError: a contact needs a name")
            table[rid] = {"email": False, "is_company": False, "customer_rank": 0, **vals}
        elif model == "sale.order":
            if vals.get("partner_id") not in self.data["res.partner"]:
                raise xmlrpc.client.Fault(1, "ValidationError: a sales order needs a customer (partner_id)")
            cmds = vals.get("order_line") or []
            for cmd in cmds:                              # check every line first: Odoo creates all or nothing
                if not (isinstance(cmd, (list, tuple)) and len(cmd) == 3 and cmd[0] == 0 and isinstance(cmd[2], dict)):
                    raise xmlrpc.client.Fault(1, f"ValueError: an order line is written as [0, 0, {{fields}}], "
                                                 f"not {cmd!r}")
                self._check_line(cmd[2])
            table[rid] = {**{k: v for k, v in vals.items() if k != "order_line"}, "name": f"S{self.next_so:05d}",
                          "state": "draft"}
            self.next_so += 1
            self.next_id[model] += 1
            for cmd in cmds:
                self._create("sale.order.line", {**cmd[2], "order_id": rid})
            return rid
        elif model == "sale.order.line":
            if vals.get("order_id") not in self.data["sale.order"]:
                raise xmlrpc.client.Fault(1, "ValidationError: a line needs its order (order_id)")
            self._check_line(vals)
            p = self.data["product.product"][vals["product_id"]]
            table[rid] = {"product_uom_qty": 1.0, "price_unit": p["list_price"], "name": p["name"], **vals}
            table[rid]["product_uom_qty"] = float(table[rid]["product_uom_qty"])
            table[rid]["price_unit"] = float(table[rid]["price_unit"])
        else:
            raise xmlrpc.client.Fault(1, f"AccessError: the practice server doesn't let you create {model} records")
        self.next_id[model] += 1
        return rid

    def _check_line(self, vals):
        for f in vals:
            if f not in _FIELDS["sale.order.line"] or f == "display_name":
                raise xmlrpc.client.Fault(1, f"ValueError: Invalid field '{f}' in 'sale.order.line'")
        if vals.get("product_id") not in self.data["product.product"]:
            raise xmlrpc.client.Fault(1, "ValidationError: a line needs a product (product_id, a product.product id)")

    def _confirm(self, ids):
        ids = [ids] if isinstance(ids, int) else list(ids)
        for i in ids:
            so = self.data["sale.order"].get(i)
            if so is None:
                raise xmlrpc.client.Fault(1, f"MissingError: record sale.order({i}) doesn't exist")
            if so["state"] != "draft":
                raise xmlrpc.client.Fault(1, f"UserError: {so['name']} isn't a quotation any more")
            if not self._value("sale.order", i, "order_line"):
                raise xmlrpc.client.Fault(1, "UserError: there's nothing to confirm: add a line first")
            so["state"] = "sale"
            for ln in self.data["sale.order.line"].values():          # reserve the stock, oldest quants first
                if ln["order_id"] != i:
                    continue
                need = ln["product_uom_qty"]
                for q in self.data["stock.quant"].values():
                    if need and q["product_id"] == ln["product_id"] and \
                            self.data["stock.location"][q["location_id"]]["usage"] == "internal":
                        take = min(need, q["quantity"] - q["reserved_quantity"])
                        q["reserved_quantity"] += take
                        need -= take
        return True

    # --- the /xmlrpc/2/object endpoint
    def execute_kw(self, db, uid, key, model, method, args=None, kwargs=None):
        if (db, uid, key) != (self.DB, self.UID, self.KEY):
            raise xmlrpc.client.Fault(3, "AccessDenied: wrong database, user id or key")
        args, kwargs = list(args or []), dict(kwargs or {})
        names = {"search": ["domain", "offset", "limit", "order"], "search_count": ["domain"],
                 "search_read": ["domain", "fields", "offset", "limit", "order"], "read": ["ids", "fields"],
                 "create": ["vals"], "write": ["ids", "vals"], "name_search": ["name", "args", "operator", "limit"],
                 "action_confirm": ["ids"]}
        if method not in names or (method == "action_confirm" and model != "sale.order"):
            raise xmlrpc.client.Fault(1, f"AttributeError: The method '{method}' does not exist on the model "
                                         f"'{model}' (in the practice server)")
        call = dict(zip(names[method], args))
        call.update(kwargs)
        if method == "search":
            return self._search(model, call.get("domain", []), call.get("offset", 0), call.get("limit"),
                                call.get("order"))
        if method == "search_count":
            return len(self._search(model, call.get("domain", [])))
        if method == "search_read":
            ids = self._search(model, call.get("domain", []), call.get("offset", 0), call.get("limit"),
                               call.get("order"))
            return self._read(model, ids, call.get("fields"))
        if method == "read":
            return self._read(model, call["ids"], call.get("fields"))
        if method == "create":
            return self._create(model, call["vals"])
        if method == "write":
            m, table = self._table(model)
            for i in ([call["ids"]] if isinstance(call["ids"], int) else call["ids"]):
                table[i].update(call["vals"])
            return True
        if method == "name_search":
            dom = [["name", call.get("operator", "ilike"), call.get("name", "")]] + list(call.get("args") or [])
            ids = self._search(model, dom, limit=call.get("limit", 100))
            return [[i, self._value(model, i, "display_name")] for i in ids]
        return self._confirm(call["ids"])


def _start_practice_server(odoo):
    class Handler(SimpleXMLRPCRequestHandler):
        rpc_paths = ("/xmlrpc/2/common", "/xmlrpc/2/object")

        def log_message(self, *args):
            pass

    server = MultiPathXMLRPCServer(("127.0.0.1", 0), requestHandler=Handler, logRequests=False, allow_none=True)
    common, obj = SimpleXMLRPCDispatcher(allow_none=True), SimpleXMLRPCDispatcher(allow_none=True)
    common.register_function(odoo.version, "version")
    common.register_function(odoo.authenticate, "authenticate")
    obj.register_function(odoo.execute_kw, "execute_kw")
    server.add_dispatcher("/xmlrpc/2/common", common)
    server.add_dispatcher("/xmlrpc/2/object", obj)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    return server, f"http://127.0.0.1:{server.server_address[1]}"


# ----------------------------------------------------------------------------- the checks

def run_checks():
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(errors="replace")          # any console can print the product names
    odoo = PracticeOdoo()
    server, url = _start_practice_server(odoo)
    results = []

    def report(name, ok, detail=""):
        results.append(ok)
        print(f"{'PASS' if ok else 'FAIL'}  {name}" + (f"\n      {detail}" if detail and not ok else ""))

    def attempt(fn, *a, **kw):
        """Run one of your functions: (result, None) or (None, a message saying what went wrong)."""
        try:
            return fn(*a, **kw), None
        except NotImplementedError as e:
            return None, f"not done yet ({e})"
        except xmlrpc.client.Fault as e:
            return None, f"the server refused a call: {e.faultString}"
        except Exception as e:                                              # noqa: BLE001
            return None, f"{type(e).__name__}: {e}"

    db, key = PracticeOdoo.DB, PracticeOdoo.KEY
    print(f"Practice server on {url} (database '{db}', login '{PracticeOdoo.LOGIN}')\n")

    # Step 1: connect
    got, err = attempt(connect, url, db, PracticeOdoo.LOGIN, key)
    models = uid = None
    if err:
        report("step 1: connect() logs in", False, err)
    elif not (isinstance(got, tuple) and len(got) == 2):
        report("step 1: connect() logs in", False, f"expected (uid, models), got {got!r}")
    else:
        uid, models = got
        report("step 1: connect() logs in and returns your user id", uid == PracticeOdoo.UID,
               "" if uid == PracticeOdoo.UID else f"uid should be {PracticeOdoo.UID}, got {uid!r}")
        try:
            models.execute_kw(db, PracticeOdoo.UID, key, "res.partner", "search_count", [[]])
            report("step 1: the models proxy reaches /xmlrpc/2/object", True)
        except Exception as e:                                              # noqa: BLE001
            report("step 1: the models proxy reaches /xmlrpc/2/object", False, f"{type(e).__name__}: {e}")
            models = None
    if not err:
        got, err2 = attempt(connect, url, db, PracticeOdoo.LOGIN, "a-wrong-key")
        report("step 1: a wrong key raises an error", err2 is not None and "not done yet" not in err2,
               "" if err2 else "connect() returned normally: authenticate() gives False for a failed login, "
                               "so check for it and raise RuntimeError")

    if models is None or uid != PracticeOdoo.UID:
        print("\nSteps 2 and 3 are checked once step 1 passes.")
        server.shutdown()
        return 1

    # Step 2: read_bike_stock
    want = {"Touring Bike": 6.0, "Touring Bike – custom colour": 0.0, "City Bike": 3.0}
    got, err = attempt(read_bike_stock, models, db, uid, key, "Bikes / Finished")
    if err:
        report("step 2: read_bike_stock() returns every bike's stock", False, err)
    elif not isinstance(got, dict):
        report("step 2: read_bike_stock() returns a dict", False, f"got {type(got).__name__}: {got!r}")
    else:
        extra, missing = sorted(set(got) - set(want)), sorted(set(want) - set(got))
        hint = []
        if "Bike pump" in extra:
            hint.append("'Bike pump' is in Bikes / Components, not Bikes / Finished: filter on the category, "
                        "not the name")
        elif extra:
            hint.append(f"not bikes: {extra}")
        if missing:
            hint.append(f"missing: {missing} (a bike with nothing on hand still belongs in the dict)")
        report("step 2: exactly the products in the category", not extra and not missing, "; ".join(hint))
        wrong = {k: v for k, v in got.items() if k in want and abs(float(v) - want[k]) > 1e-9}
        report("step 2: quantities on hand (stock at customers doesn't count)", not wrong and not missing,
               f"wrong: {wrong}; expected {want}" if wrong else "")
        comp, err = attempt(read_bike_stock, models, db, uid, key, "Bikes / Components")
        ok = isinstance(comp, dict) and comp.get("Bike pump") == 5 and "City Bike" not in comp
        report("step 2: the category argument is used (Bikes / Components gives the parts)", ok,
               "" if ok else (err or f"got {comp!r}"))

    # Step 3: create_web_order
    sos = odoo.data["sale.order"]
    partners = odoo.data["res.partner"]

    def web_partners():
        return [i for i, p in partners.items() if p["name"] == WEB_CUSTOMER]

    before = set(sos)
    free_before = odoo._value("product.product", 8, "free_qty")
    got, err = attempt(create_web_order, models, db, uid, key, "City Bike")
    if err:
        report("step 3: create_web_order() creates an order", False, err)
    elif not (isinstance(got, tuple) and len(got) == 2 and got[0] in sos):
        report("step 3: create_web_order() returns (order id, order name)", False,
               f"got {got!r}; new orders on the server: {sorted(set(sos) - before)}")
    else:
        so_id, so_name = got
        so = sos[so_id]
        lines = [ln for ln in odoo.data["sale.order.line"].values() if ln["order_id"] == so_id]
        report("step 3: returns the order's id and its name", so_name == so["name"],
               "" if so_name == so["name"] else f"the order is called {so['name']!r}, you returned {so_name!r}")
        report("step 3: the customer is a new contact called 'Web customer'",
               len(web_partners()) == 1 and so["partner_id"] == web_partners()[0],
               f"contacts called {WEB_CUSTOMER!r}: {len(web_partners())}; the order's customer is "
               f"{partners.get(so['partner_id'], {}).get('name')!r}")
        ok = len(lines) == 1 and lines[0]["product_id"] == 8 and lines[0]["product_uom_qty"] == 1
        report("step 3: one line, 1 x City Bike", ok, "" if ok else f"lines: {lines}")
        report("step 3: the order is confirmed (state 'sale', not a quotation)", so["state"] == "sale",
               "" if so["state"] == "sale" else f"state is {so['state']!r}: call action_confirm")
        free_after = odoo._value("product.product", 8, "free_qty")
        report("step 3: confirming reserved 1 City Bike", free_before - free_after == 1,
               "" if free_before - free_after == 1 else f"free quantity went from {free_before} to {free_after}")

        got2, err = attempt(create_web_order, models, db, uid, key, "Touring Bike", qty=2)
        ok = (not err and len(web_partners()) == 1 and isinstance(got2, tuple) and got2[0] in sos
              and got2[0] != so_id and sos[got2[0]]["partner_id"] == web_partners()[0])
        report("step 3: a second order reuses the same customer (and takes qty=2)", ok and any(
            ln["product_uom_qty"] == 2 for ln in odoo.data["sale.order.line"].values() if ln["order_id"] == got2[0]),
            "" if ok else (err or f"contacts called {WEB_CUSTOMER!r}: {len(web_partners())}"))

    count = len(sos)
    _, err = attempt(create_web_order, models, db, uid, key, "Mountain Bike")
    report("step 3: an unknown product raises an error and creates no order", err is not None and
           "not done yet" not in err and len(sos) == count,
           err if err and "not done yet" in err else "" if err else
           "no error: raise ValueError when the product search finds nothing")

    server.shutdown()
    print(f"\n{sum(results)} of {len(results)} checks passed.")
    return 0 if all(results) else 1


if __name__ == "__main__":
    if "--live" in sys.argv[1:]:
        live()
    else:
        sys.exit(run_checks())
