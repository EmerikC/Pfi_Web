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
                this.HttpContext.response.conflict("You have already liked this post");
            }
        } else
            this.HttpContext.response.unAuthorized("Unauthorized access");
    }
    remove(id) {
        const userAuth = this.HttpContext.authorizations;
        const userId = this.HttpContext.user ? this.HttpContext.user.Id : null;
        // Must be a user or a superUser and be the owner of the like to remove it
        const authorized = userAuth?.writeAccess === AccessControl.user().writeAccess || userAuth?.writeAccess === AccessControl.superUser().writeAccess;

        if (authorized) {
            const like = this.repository.get(id);
            if (like) {
                const isOwner = like.UserId === userId;
                if (isOwner) {
                    if (this.repository.remove(id)) {
                        this.HttpContext.response.deleted();
                    } else {
                        this.HttpContext.response.notFound("Resource not found.");
                    }
                } else {
                    this.HttpContext.response.unAuthorized("Unauthorized access");
                }
            } else {
                this.HttpContext.response.notFound("Resource not found.");
            }
        } else {
            this.HttpContext.response.unAuthorized("Unauthorized access");
        }
    }
}