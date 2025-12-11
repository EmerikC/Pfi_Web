class Posts_API {
    static serverHost() {
        // return "http://localhost:5000";
        return "pfi-web-addza3ejhsdrg7aq.canadacentral-01.azurewebsites.net";
    }
    static checkConflictURL() { return this.serverHost() + "/accounts/conflict" };
    static POSTS_API_URL() { return this.serverHost() + "/api/posts" };
    static POSTLIKES_ACTIONS_URL() { return this.serverHost() + "/postlikes/togglelike" };
    static ACCOUNTS_API_URL() { return this.serverHost() + "/api/accounts" };
    static ACCOUNTS_ACTIONS_URL() { return this.serverHost() + "/accounts" };
    static TOKEN_URL() { return this.serverHost() + "/token" };
    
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

    //#region Posts actions
    static async HEAD() {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.POSTS_API_URL(),
                type: 'HEAD',
                contentType: 'text/plain',
                complete: data => { resolve(data.getResponseHeader('ETag')); },
                error: (xhr) => { Posts_API.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }
    static async Get(id = null) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.POSTS_API_URL() + (id != null ? "/" + id : ""),
                complete: data => { resolve({ ETag: data.getResponseHeader('ETag'), data: data.responseJSON }); },
                error: (xhr) => { Posts_API.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }
    static async GetQuery(queryString = "") {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.POSTS_API_URL() + queryString,
                complete: data => {
                    resolve({ ETag: data.getResponseHeader('ETag'), data: data.responseJSON });
                },
                error: (xhr) => {
                    Posts_API.setHttpErrorState(xhr); resolve(null);
                }
            });
        });
    }
    static async Save(data, create = true) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: create ? this.POSTS_API_URL() : this.POSTS_API_URL() + "/" + data.Id,
                type: create ? "POST" : "PUT",
                contentType: 'application/json',
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                data: JSON.stringify(data),
                success: (data) => { resolve(data); },
                error: (xhr) => { Posts_API.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }
    static async DeletePost(id) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.POSTS_API_URL() + "/" + id,
                type: "DELETE",
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                success: () => {
                    resolve(true);
                },
                error: (xhr) => {
                    Posts_API.setHttpErrorState(xhr); resolve(null);
                }
            });
        });
    }
    //#endregion

    //#region Like actions
    static async ToggleLike(postId) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.POSTLIKES_ACTIONS_URL(),
                type: 'POST',
                contentType: 'application/json',
                headers: { "Authorization": `Bearer ${this.getBearerToken()}` },
                data: JSON.stringify({ PostId: postId }),
                success: (data) => { resolve(data); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }
    //#endregion

    //#region Account actions

    //#region Basic actions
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
                url: this.ACCOUNTS_ACTIONS_URL() + "/logout?userId=" + userId,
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
                url: this.ACCOUNTS_ACTIONS_URL() + "/register",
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
                url: this.ACCOUNTS_ACTIONS_URL() + "/verify?id=" + id + "&code=" + code,
                success: (user) => { resolve(user); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }

    static async Modify(data) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_ACTIONS_URL() + "/modify",
                type: 'PUT',
                contentType: 'application/json',
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                data: JSON.stringify(data),
                success: (user) => { resolve(user); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }

    static async DeleteUser(id) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_ACTIONS_URL() + "/remove/" + id,
                type: 'GET',
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                success: () => { resolve(true); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(false); }
            });
        });
    }
    //#endregion

    //#region Admin actions
    static async GetAll() {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.ACCOUNTS_API_URL(),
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
                url: this.ACCOUNTS_ACTIONS_URL() + "/promote",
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
                url: this.ACCOUNTS_ACTIONS_URL() + "/toggleblock",
                type: 'POST',
                contentType: 'application/json',
                headers: { 'Authorization': 'Bearer ' + this.getBearerToken() },
                data: JSON.stringify({ Id: userId }),
                success: (user) => { resolve(user); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }
    //#endregion

    //#endregion
}
