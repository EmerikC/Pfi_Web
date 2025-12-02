class PostLikes_API {
    static POSTLIKES_API_URL() {
        return "http://localhost:5000/api/postlikes";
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
    static getBearerToken() {
        return sessionStorage.getItem('token');
    }
    static async Create(postId) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.POSTLIKES_API_URL(),
                type: 'POST',
                contentType: 'application/json',
                headers: { "Authorization": `Bearer ${this.getBearerToken()}` },
                data: JSON.stringify({ PostId: postId }),
                success: (data) => { resolve(data); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(null); }
            });
        });
    }
    static async Delete(likeId) {
        this.initHttpState();
        return new Promise(resolve => {
            $.ajax({
                url: this.POSTLIKES_API_URL() + "/" + likeId,
                type: 'DELETE',
                headers: { "Authorization": `Bearer ${this.getBearerToken()}` },
                success: () => { resolve(true); },
                error: (xhr) => { this.setHttpErrorState(xhr); resolve(false); }
            });
        });
    }
}
