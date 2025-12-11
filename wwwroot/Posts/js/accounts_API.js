class Accounts_API {
    static serverHost() {
        return "http://localhost:5000";
    }
    static TOKEN_URL() { return this.serverHost() + "/token" };
    static ACCOUNTS_API_URL() { return this.serverHost() + "/accounts" };
    static ACCOUNTS_CRUD_URL() { return this.serverHost() + "/api/accounts" };
    
    static getBearerToken() {
        return sessionStorage.getItem('token');
    }
    
    static initHttpState() {
        this.currentHttpError = "";
        this.currentStatus = 0;
        this.error = false;
    }
    static setHttpErrorState(xhr) {
        if (xhr.responseJSON)
            this.currentHttpError = xhr.responseJSON.error_description;
        else
            this.currentHttpError = xhr.statusText == 'error' ? "Service introuvable" : xhr.statusText;
        this.currentStatus = xhr.status;
        this.error = true;
    }

    static async Login(Email, Password) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.TOKEN_URL(),
                type: 'POST',
                contentType: 'application/json',
                data: JSON.stringify({ Email, Password }),
                success: (token) => { resolve(token); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }

    static async Logout(userId) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_API_URL() + "/logout?userId=" + userId,
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                success: () => { resolve(true); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(false); }
            });
        });
    }

    static async Register(data) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_API_URL() + "/register",
                type: 'POST',
                contentType: 'application/json',
                data: JSON.stringify(data),
                success: (user) => { resolve(user); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }

    static async Verify(id, code) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_API_URL() + "/verify?id=" + id + "&code=" + code,
                success: (user) => { resolve(user); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }

    static async Modify(data) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_API_URL() + "/modify",
                type: 'PUT',
                contentType: 'application/json',
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                data: JSON.stringify(data),
                success: (user) => { resolve(user); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }

    static async Delete(id) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_API_URL() + "/remove/" + id,
                type: 'GET',
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                success: () => { resolve(true); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(false); }
            });
        });
    }

    // Admin operations
    static async GetAll() {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_CRUD_URL(),
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                success: (users) => { resolve(users); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }

    static async Promote(userId) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_API_URL() + "/promote",
                type: 'POST',
                contentType: 'application/json',
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                data: JSON.stringify({ Id: userId }),
                success: (user) => { resolve(user); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }

    static async Block(userId) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_API_URL() + "/block",
                type: 'POST',
                contentType: 'application/json',
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                data: JSON.stringify({ Id: userId }),
                success: (user) => { resolve(user); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }
}
