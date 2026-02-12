import * as pulumi from "@pulumi/pulumi";
import * as aws from "@pulumi/aws";

class EnvConfig {
    awsConfig: pulumi.Config;
    private providerInstance: aws.Provider | undefined;

    constructor() {
       this.awsConfig = new pulumi.Config("ENV");
    }

    public getAWSProvider(): aws.Provider {
        if (!this.providerInstance) {
            this.providerInstance = new aws.Provider("provider", {
                accessKey: this.awsConfig.requireSecret("accessKey"),
                secretKey: this.awsConfig.requireSecret("secretKey"),
                region: "us-east-1" as aws.Region,
            });
        }
        return this.providerInstance;
    }

    get DBPassword() : pulumi.Output<string> {
        return this.awsConfig.requireSecret("dbPassword");
    }

    get KeyPairName() : string {
        return this.awsConfig.require("keyPairName");
    }
}

export const ENV = new EnvConfig();
