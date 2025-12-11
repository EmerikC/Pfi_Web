import Repository from '../models/repository.js';
import Controller from './Controller.js';
import PostLikeModel from '../models/postLike.js';
import AccessControl from '../accessControl.js';

export default class PostLikeController extends Controller {
    constructor(HttpContext) {
        super(HttpContext, new Repository(new PostLikeModel()), AccessControl.user());
    }
    head() {
        this.HttpContext.response.notImplemented("This method is not allowed on likes");
    }
    get(id) {
        this.HttpContext.response.notImplemented("This method is not allowed on likes");
    }
    put(data) {
        this.HttpContext.response.notImplemented("This method is not allowed on likes");
    }
    post(data) {
        this.HttpContext.response.notImplemented("This method is not allowed on likes");
    }
    remove(id) {
        this.HttpContext.response.notImplemented("This method is not allowed on likes")
    }
    togglelike(data) {
        // Must be a superUser or user to like a post
        if (this.HttpContext.authorizations?.writeAccess === AccessControl.superUser().writeAccess
            || this.HttpContext.authorizations?.writeAccess === AccessControl.user().writeAccess) {
            // The user associated with the like is the authenticated user
            data.UserId = this.HttpContext.user.Id;
            
            // Check if user already liked this post
            const existingLike = this.repository.getAll().find(like => 
                like.PostId === data.PostId && like.UserId === data.UserId
            );
            
            if (!existingLike) {
                data = this.repository.add(data);
                if (this.repository.model.state.isValid) {
                    this.HttpContext.response.created(data);
                } else {
                    if (this.repository.model.state.inConflict)
                        this.HttpContext.response.conflict(this.repository.model.state.errors);
                    else
                        this.HttpContext.response.badRequest(this.repository.model.state.errors);
                }
            } else {
                this.repository.remove(existingLike.id);
                this.HttpContext.response.deleted();
            }
        } else
            this.HttpContext.response.unAuthorized("Unauthorized access");
    }
}